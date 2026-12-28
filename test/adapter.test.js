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
