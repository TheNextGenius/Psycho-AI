// Inference stays in the browser worker. Only static model files cross the network.
import { Wllama } from './wllama.js';
import { systemVoice } from './character.js';
import { starterModel } from './data.js';
import { full } from './model-info.js';

const url = name => new URL(name, import.meta.url).href;
const cacheName = 'psycho-1.1-v1';
let loaded, engine;

async function sha(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

async function verifiedPart(cache, name, digest, signal) {
  const key = url(name);
  const hit = await cache?.match(key).catch(() => null);
  if (hit) {
    const blob = await hit.blob();
    if (await sha(await blob.arrayBuffer()) === digest) return blob;
  }
  const response = await fetch(key, { signal, cache: 'no-store' });
  if (!response.ok) throw Error('Download interrupted. Tap Retry when you have a stable connection.');
  const blob = await response.blob();
  if (await sha(await blob.arrayBuffer()) !== digest) throw Error('Model verification failed. Reload and retry.');
  // Some private tabs do not allow durable storage. They can still run the model.
  if (cache) await cache.put(key, new Response(blob)).catch(() => {});
  return blob;
}

async function mobileFiles(signal, progress) {
  const cache = await globalThis.caches?.open(cacheName).catch(() => null);
  const manifest = await (await fetch(url('mobile.json'), { signal })).json();
  const parts = [];
  let bytes = 0;
  for (const digest of manifest.parts) {
    signal.throwIfAborted();
    progress('Loading Psycho · ' + Math.floor(100 * bytes / manifest.bytes) + '%');
    const blob = await verifiedPart(cache, digest + '.bin', digest, signal);
    bytes += blob.size;
    parts.push(blob);
  }
  const adapter = await verifiedPart(cache, 'identity.gguf', manifest.adapter, signal);
  return { weights: new Blob(parts), adapter };
}

async function fullFile(file, signal, progress) {
  const manifest = await (await fetch(url('full-parts.json'), { signal })).json();
  if (file?.size !== full.bytes || manifest.sha256 !== full.sha256) throw Error('Select the original Psycho 1.1 Full GGUF.');
  for (const [i, digest] of manifest.parts.entries()) {
    signal.throwIfAborted();
    progress('Verifying Full · ' + Math.floor(i * 100 / manifest.parts.length) + '%');
    const chunk = file.slice(i * manifest.chunk, (i + 1) * manifest.chunk);
    if (await sha(await chunk.arrayBuffer()) !== digest) throw Error('This file does not match the official Psycho 1.1 Full release.');
  }
  return { weights: file };
}

async function load(model, signal, progress) {
  if (engine && loaded === model) return;
  if (engine) await engine.exit();
  loaded = engine = undefined;
  const files = model.id === full.id ? await fullFile(model.file, signal, progress) : await mobileFiles(signal, progress);
  signal.throwIfAborted();
  progress('Starting ' + model.name + ' on this device…');
  const instance = new Wllama({ default: url('wllama.wasm') }, { suppressNativeLog: true });
  instance.setCompat({ wasm: url('compat.wasm') });
  try {
    await instance.loadModel([files.weights], {
      n_threads: 1, n_gpu_layers: 0, n_ctx: 3072, n_batch: 128, n_ubatch: 128, warmup: false,
      reasoning: false, jinja: true, lora_adapters: files.adapter ? [{ blob: files.adapter, scale: 1 }] : []
    });
    engine = instance;
    loaded = model;
  } catch (e) {
    console.error(e);
    await instance.exit().catch(() => {});
    throw Error('Psycho could not start. Close other tabs and retry in an up-to-date browser with enough free memory.');
  }
}

export async function answer(model, { question, history, memory, excerpts, detailed }, signal, progress, emit) {
  await load(model, signal, progress);
  signal.throwIfAborted();
  const prompt = excerpts.length ? 'Excerpts:\n' + excerpts.join('\n\n') + '\n\nQuestion: ' + question : question;
  const system = systemVoice({ modelName: starterModel.name, memory, grounded: excerpts.length > 0, followUp: history.length > 0, detailed });
  const maxTokens = detailed ? 512 : 256;
  const cost = async text => (await engine.tokenize(text)).length;
  let budget = 3072 - maxTokens - 160 - await cost(system + prompt);
  if (budget < 0) throw Error('Message too long. Shorten the text or remove the attachment.');
  const messages = [{ role: 'user', content: prompt }];
  for (const [user, reply] of history.toReversed()) {
    budget -= await cost(user + reply) + 30;
    if (budget < 0) break;
    messages.unshift({ role: 'user', content: user }, { role: 'assistant', content: reply });
  }
  messages.unshift({ role: 'system', content: system });
  signal.throwIfAborted();
  progress('Working the angles…');
  const stream = await engine.createChatCompletion({
    messages, stream: true, abortSignal: signal, max_tokens: maxTokens,
    temperature: detailed && !excerpts.length ? 0.55 : 0, top_p: 0.85, repeat_penalty: 1.08,
    chat_template_kwargs: { enable_thinking: false }
  });
  for await (const chunk of stream) {
    signal.throwIfAborted();
    const choice = chunk.choices[0];
    if (choice?.delta.content) emit(choice.delta.content);
    if (choice?.finish_reason === 'length') return 'maxTokens';
  }
  signal.throwIfAborted();
  return 'complete';
}
