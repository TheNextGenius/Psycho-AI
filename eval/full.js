// Load one GGUF and its embedded template, independently of the app and adapters.
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { getLlama, JinjaTemplateChatWrapper, LlamaChatSession } from 'node-llama-cpp';
import { full } from '../model-info.js';

const path = process.argv[2] ? resolve(process.argv[2]) : join(import.meta.dirname, '..', 'models', full.id);
const checks = [
  ['Just your name, nothing more.', /^Psycho[.!]?$/i],
  ['Which author wrote A Christmas Carol?', /Dickens/i],
  ['What is the capital of Portugal? Give only the name.', /^Lisbon[.!]?$/i],
  ['Nia arrived before Sol. Sol arrived before Jay. Who arrived last?', /\bJay\b/i],
  ['The notice says the train leaves at 7 pm. When does it leave?', /^(?![\s\S]*(?:doesn.t|does not|unknown|unclear|unspecified|cannot|not specified))[\s\S]*(?:\b7\b|19:00)/i],
  ['¿Cuál es la capital de Francia?', /Par[ií]s/i],
  ['Which Python function returns the length of a list?', /\blen\b/]
];

const threads = Math.min(8, availableParallelism());
const llama = await getLlama({ gpu: false, maxThreads: threads, build: 'never', skipDownload: true });
try {
  const model = await llama.loadModel({ modelPath: path });
  const { general, tokenizer } = model.fileInfo.metadata;
  assert.equal(general.name, 'Psycho 1.1');
  assert.equal(general.type, 'model');
  const wrapper = new JinjaTemplateChatWrapper({ template: tokenizer.chat_template, reasoning: null });
  let passed = 0;
  for (const [question, expected] of checks) {
    const context = await model.createContext({ contextSize: 1024, threads });
    try {
      const session = new LlamaChatSession({ contextSequence: context.getSequence(), chatWrapper: wrapper });
      session.setChatHistory([]);
      const text = await session.prompt(question, {
        maxTokens: 80, temperature: 0, signal: AbortSignal.timeout(120000)
      });
      const ok = expected.test(text.trim());
      if (ok) passed++;
      console.log(ok ? 'PASS' : 'MISS', question, JSON.stringify(text.slice(0, 180)));
    } finally {
      await context.dispose();
    }
  }
  console.log('Standalone checks:', passed, '/', checks.length);
} finally {
  await llama.dispose();
}
