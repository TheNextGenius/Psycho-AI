import { availableParallelism } from 'node:os';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { join } from 'node:path';
import { getLlama, LlamaChatSession, QwenChatWrapper } from 'node-llama-cpp';

import { full, large } from './model-info.js';
import { verify } from './download.js';
import { systemVoice } from './character.js';
import { starterModel, baseModel } from './public/data.js';

const folder = join(import.meta.dirname, 'models');
const starter = 'Qwen3-0.6B-Q4_K_M.gguf';
const digest = 'ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a';

async function verified(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex') === digest;
}

export async function prepare() {
  await mkdir(folder, { recursive: true });
  const path = join(folder, starter);
  try {
    if (await verified(path)) return path;
    throw new Error('Invalid starter model. Move ' + path + ' aside and restart.');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  async function* parts() {
    for (let i = 1; i <= 5; i++) {
      yield* createReadStream(join(import.meta.dirname, 'node_modules',
        'tripilot-model-qwen-part-' + i, 'artifacts', 'weights.part'));
    }
  }
  const temp = path + '.' + process.pid;
  try {
    await pipeline(parts(), createWriteStream(temp, { flags: 'wx' }));
    if (!await verified(temp)) throw new Error('Model integrity check failed. Run npm ci --ignore-scripts.');
    await rename(temp, path);
    return path;
  } finally {
    await rm(temp, { force: true });
  }
}

export async function createEngine({
  adapter = join(import.meta.dirname, 'training', 'psycho-1.1.gguf')
} = {}) {
  await mkdir(folder, { recursive: true });
  const files = await readdir(folder, { withFileTypes: true });
  const installed = files.some(file => file.isFile() && file.name === full.id);
  if (installed && !await verify(join(folder, full.id), full)) {
    throw Error('Unexpected Psycho Full weights. Move the file aside and run npm run model:full.');
  }
  // The standalone model can run without reading the quantized base or LoRA.
  let prepared = false;
  if (!installed) {
    await prepare();
    prepared = true;
  }
  const llama = await getLlama({
    gpu: process.env.PSYCHO_GPU === 'auto' ? 'auto' : false,
    maxThreads: Math.min(8, availableParallelism()), build: 'never', skipDownload: true
  });
  const models = [starterModel, baseModel];
  if (installed) models.unshift({ id: full.id, name: full.name });
  for (const file of files) {
    if (file.isFile() && file.name !== starter && file.name !== full.id && file.name.endsWith('.gguf')) {
      models.push({ id: file.name, name: file.name === large.id ? large.name : file.name.slice(0, -5) });
    }
  }

  let model, current;
  async function answer({ id, question, history, excerpts, detailed, memory }, signal, emit) {
    if (!models.some(m => m.id === id)) throw new Error('Unknown model');
    const file = id === starterModel.id || id === baseModel.id ? starter : id;
    if (file === starter && !prepared) {
      await prepare();
      prepared = true;
    }
    if (file !== current) {
      current = undefined;
      await model?.dispose();
      model = await llama.loadModel({ modelPath: join(folder, file) });
      current = file;
    }
    signal.throwIfAborted();
    const context = await model.createContext({
      contextSize: 4096, threads: Math.min(8, availableParallelism()),
      lora: id === starterModel.id ? { adapters: [{ filePath: adapter, scale: 1 }] } : undefined
    });
    try {
      const systemPrompt = systemVoice({
        detailed, memory, grounded: excerpts.length > 0, followUp: history.length > 0,
        modelName: file === starter || file === full.id ? starterModel.name : models.find(item => item.id === id).name
      });
      const session = new LlamaChatSession({
        contextSequence: context.getSequence(), systemPrompt,
        chatWrapper: [starter, full.id, large.id].includes(file) ? new QwenChatWrapper({ thoughts: 'discourage' }) : 'auto'
      });
      const prompt = excerpts.length
        ? 'Excerpts:\n' + excerpts.join('\n\n') + '\n\nQuestion: ' + question : question;
      const maxTokens = detailed ? 768 : 320;
      let budget = context.contextSize - maxTokens - 256 - model.tokenize(systemPrompt + prompt).length;
      if (budget < 0) throw new RangeError('Message too long. Shorten the text or remove the attachment.');
      const turns = [];
      for (const [user, reply] of history.toReversed()) {
        budget -= model.tokenize(user).length + model.tokenize(reply).length + 48;
        if (budget < 0) break;
        turns.unshift({ type: 'user', text: user }, { type: 'model', response: [reply] });
      }
      session.setChatHistory([...session.getChatHistory(), ...turns]);
      const result = await session.promptWithMeta(prompt, {
        maxTokens, signal, temperature: detailed && !excerpts.length ? 0.55 : 0, topP: 0.85, repeatPenalty: { penalty: 1.08 },
        onTextChunk: emit
      });
      return result.stopReason;
    } finally {
      await context.dispose();
    }
  }
  return { models, answer, close: () => llama.dispose() };
}
