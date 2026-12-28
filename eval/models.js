import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { starterModel } from '../public/data.js';
import { performance } from 'node:perf_hooks';
import { createEngine } from '../engine.js';
import { full, large } from '../model-info.js';

const checks = [
  ['Name the capital of Japan. One word only.', /^Tokyo[.!]?$/i],
  ['What is the project codename?', /solar finch/i, ['The project codename is Solar Finch.']],
  ['What color did I choose?', /teal/i, [], [['I chose teal.', 'Understood.']]],
  ['Which language do I prefer for scripts?', /python/i, [], [], 'I prefer Python for scripts.'],
  ['Ava is taller than Jo. Jo is taller than Max. Who is shortest? One name.', /^Max[.!]?$/i],
  ['Give the combined cost in dollars. Just the number.', /^(?:\$)?15(?:\.00)?[.]?$/, ['[A] The cable costs $6.', '[B] The lamp costs $9.']]
];

// Use separate processes so the native model cache and peak RSS reset.
if (!process.argv[2]) {
  const ids = [starterModel.id];
  for (const model of [full, large]) {
    if (existsSync(new URL('../models/' + model.id, import.meta.url))) ids.push(model.id);
  }
  for (const id of ids) {
    const child = spawnSync(process.execPath, [process.argv[1], id], { stdio:'inherit' });
    if (child.status !== 0) process.exit(child.status || 1);
  }
  process.exit(0);
}
const engine = await createEngine();
try {
  const m = engine.models.find(item => item.id === process.argv[2]);
  if (!m) throw Error('Model is not installed.');
  let passed = 0;
  const start = performance.now();
  for (const [question, expected, excerpts = [], history = [], memory] of checks) {
    let reply = '';
    await engine.answer({ id: m.id, question, history, excerpts, memory, detailed: false },
      AbortSignal.timeout(120000), token => { reply += token; });
    const ok = expected.test(reply.trim());
    if (ok) passed++;
    console.log(ok ? 'PASS' : 'MISS', question, reply.slice(0, 110));
  }
  console.log(m.name, { passed, total: checks.length, seconds: Math.round((performance.now() - start) / 1000),
    processPeakMiB: Math.round(process.resourceUsage().maxRSS / 1024) });
} finally {
  await engine.close();
}
