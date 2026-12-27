// Optional 1.7B GGUF, pinned by digest. No Docker daemon or account required.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { link, mkdir, unlink } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { large } from './model-info.js';

const folder = new URL('./models/', import.meta.url);
const target = new URL(large.id, folder);
const temp = new URL(large.id + '.part-' + process.pid, folder);
await mkdir(folder, { recursive:true });
if (existsSync(target)) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(target)) digest.update(chunk);
  if (digest.digest('hex') !== large.digest) throw Error('Unexpected file at ' + target + '. Move it aside before installing.');
  console.log(large.name + ' is installed and verified.');
  process.exit(0);
}
const auth = await fetch('https://auth.docker.io/token?service=registry.docker.io&scope=repository:ai/qwen3:pull');
if (!auth.ok) throw Error('Docker Hub authentication failed: ' + auth.status);
const { token } = await auth.json();
console.log('Downloading 1.11 GB for ' + large.name);
const response = await fetch('https://registry-1.docker.io/v2/ai/qwen3/blobs/sha256:' + large.digest,
  { headers: { Authorization: 'Bearer ' + token } });
if (!response.ok) throw Error('Download failed: ' + response.status);
const hash = createHash('sha256');
let bytes = 0;
try {
  await pipeline(response.body, async function* (source) {
    for await (const chunk of source) {
      bytes += chunk.length;
      if (bytes > large.bytes) throw Error('Unexpected model size.');
      hash.update(chunk);
      yield chunk;
    }
  }, createWriteStream(temp, {flags:'wx'}));
  if (bytes !== large.bytes || hash.digest('hex') !== large.digest) throw Error('Model integrity check failed.');
  await link(temp, target);
  console.log('Verified. Restart Psycho and choose ' + large.name + '.');
} finally {
  await unlink(temp).catch(error => { if (error.code !== 'ENOENT') throw error; });
}
