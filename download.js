// Verify an entire download before exposing its final filename.
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { link, mkdir, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';

export async function verify(path, { bytes, sha256 }) {
  const hash = createHash('sha256');
  let count = 0;
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk);
    count += chunk.length;
  }
  return count === bytes && hash.digest('hex') === sha256;
}

export async function install(path, spec, request) {
  await mkdir(dirname(path), { recursive: true });
  try {
    if (await verify(path, spec)) return;
    throw Error('Unexpected file at ' + path + '. Move it aside before installing.');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const response = await request();
  if (!response.ok) throw Error('Download failed: HTTP ' + response.status);
  const hash = createHash('sha256');
  let size = 0;
  const temp = path + '.part-' + randomUUID();
  try {
    await pipeline(response.body, async function* (stream) {
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > spec.bytes) throw Error('File exceeds expected size.');
        hash.update(chunk);
        yield chunk;
      }
    }, createWriteStream(temp, { flags: 'wx' }));
    if (size !== spec.bytes || hash.digest('hex') !== spec.sha256) throw Error('Model integrity check failed.');
    await link(temp, path);
  } finally {
    await unlink(temp).catch(e => { if (e.code !== 'ENOENT') throw e; });
  }
}
