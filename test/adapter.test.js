import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { baseModel, starterModel } from '../public/data.js';

test('the release includes the reviewed Psycho adapter and an independent Base selection', async () => {
  const data = await readFile(new URL('../training/psycho-1.1.gguf', import.meta.url));
  assert.equal(data.subarray(0, 4).toString(), 'GGUF');
  assert.equal(createHash('sha256').update(data).digest('hex'),
    'eca73af0949786209d8e318291aedb0de480f89b125a0ebeec76fe8637b716ed');
  assert.notEqual(starterModel.id, baseModel.id);
  assert.equal(starterModel.name, 'Psycho 1.1');
});

test('training prompts are unique and include self and third-person examples', async () => {
  const rows = JSON.parse(await readFile(new URL('../training/examples.json', import.meta.url)));
  const questions = new Set();
  for (const { question, reply, excerpts, intro, otherPerson } of rows) {
    assert.ok(question.trim() && reply.trim());
    assert.ok(!questions.has(question), question);
    questions.add(question);
    if (excerpts) assert.ok(Array.isArray(excerpts) && excerpts.every(t => t.trim()));
    if (intro) assert.ok(reply.includes('Psycho') && !otherPerson);
    if (otherPerson) assert.ok(!reply.includes('Psycho'));
  }
  assert.ok(rows.some(r => r.reply === 'Psycho'));
  assert.ok(rows.some(r => r.otherPerson));
});

test('the full build has its own adapter, source manifest and release digest', async () => {
  const { full } = await import('../model-info.js');
  const load = name => readFile(new URL('../training/' + name, import.meta.url));
  const fullUpdate = await load('psycho-full-adapter.gguf');
  assert.equal(fullUpdate.subarray(0, 4).toString(), 'GGUF');
  assert.notDeepEqual(fullUpdate, await load('psycho-1.1.gguf'));
  const { files } = JSON.parse(await load('source.json'));
  assert.equal(files['model.safetensors'].bytes, 1503300328);
  assert.equal(files['LICENSE'].sha256, createHash('sha256').update(await load('LICENSE')).digest('hex'));
  assert.match(full.sha256, /^[0-9a-f]{64}$/);
  assert.equal((await load('SHA256SUMS')).toString().trim(), full.sha256 + '  ' + full.id);
});
