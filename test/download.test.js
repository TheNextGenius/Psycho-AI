import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { install, verify } from '../download.js';

const data = 'example model';
const spec = { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
async function target(t) {
  const dir = await mkdtemp(join(tmpdir(), 'psycho-install-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return { dir, path: join(dir, 'model.gguf') };
}

test('installation verifies bytes and skips the network when already installed', async t => {
  const { dir, path } = await target(t);
  await install(path, spec, () => new Response(data));
  assert.ok(await verify(path, spec));
  await install(path, spec, () => assert.fail('Unnecessary request'));
  assert.deepEqual(await readdir(dir), ['model.gguf']);
});

test('corrupt, oversized, truncated and failed downloads never become models', async t => {
  const { dir, path } = await target(t);
  for (const response of [new Response('x'.repeat(data.length)), new Response(data + '!'),
    new Response('x'), new Response(null, { status: 503 })]) {
    await assert.rejects(install(path, spec, () => response));
    assert.deepEqual(await readdir(dir), []);
  }
});

test('an existing user file is preserved on a checksum mismatch', async t => {
  const { path } = await target(t);
  await writeFile(path, 'old');
  await assert.rejects(install(path, spec, () => new Response(data)), /Unexpected file/);
  assert.equal(await readFile(path, 'utf8'), 'old');
});
