import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { prepare } from '../engine.js';

const root = join(import.meta.dirname, '..');
const dist = join(import.meta.dirname, 'dist');
await mkdir(dist, { recursive:true });
const copy = (from, to) => copyFile(join(root, from), join(dist, to));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

// Only publish listed assets. Never copy the project, chats, or models folder.
for (const file of ['app.js', 'style.css', 'calculator.js', 'data.js', 'voice.js', 'wikipedia.js',
  'search.js', 'search-worker.js', 'mask.png', 'mark.svg', 'marker.woff2', 'marker-LICENSE.txt']) {
  await copy('public/' + file, file);
}
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
// Version the UI modules together so a cached phone tab cannot mix releases.
// Keep the large model URLs stable so browsers can reuse verified weights.
const versioned = source => source.replace(/(["'])(\.\/[\w-]+\.js)\1/g, (_, quote, path) =>
  quote + path + '?v=' + version + quote);
const html = await readFile(join(root, 'public/index.html'), 'utf8');
await writeFile(join(dist, 'index.html'), versioned(html).replace('<html lang="en">', '<html lang="en" data-runtime="browser">'));
await copy('node_modules/@ternlight/base/LICENSE', 'ternlight-LICENSE.txt');
await copy('character.js', 'character.js');
await copy('web/browser.js', 'browser.js');
await copy('web/full-parts.json', 'full-parts.json');
await copy('model-info.js', 'model-info.js');
for (const file of ['app.js', 'browser.js', 'voice.js']) {
  const path = join(dist, file);
  await writeFile(path, versioned(await readFile(path, 'utf8')));
}
for (const file of ['tern_engine.js', 'tern_engine_bg.wasm']) {
  await copy('node_modules/@ternlight/base/pkg-web/' + file, file);
}
const lib = 'web/node_modules/@wllama/';
await copy(lib + 'wllama/esm/index.js', 'wllama.js');
await copy(lib + 'wllama/esm/wasm/wllama.wasm', 'wllama.wasm');
await copy(lib + 'wllama-compat/wasm/wllama.wasm', 'compat.wasm');
await copy(lib + 'wllama/LICENCE', 'wllama-LICENSE.txt');
await copy('training/LICENSE', 'LICENSE.txt');
await copy('training/NOTICE', 'NOTICE.txt');
const adapter = await readFile(join(root, 'training/psycho-1.1.gguf'));
await writeFile(join(dist, 'identity.gguf'), adapter);
const manifest = { bytes: 0, adapter: sha(adapter), parts: [] };
const path = await prepare();
for await (const chunk of createReadStream(path, { highWaterMark: 16 * 1024 * 1024 })) {
  const digest = sha(chunk);
  await writeFile(join(dist, digest + '.bin'), chunk);
  manifest.parts.push(digest);
  manifest.bytes += chunk.length;
}
await writeFile(join(dist, 'mobile.json'), JSON.stringify(manifest));
console.log('Built Psycho for browsers:', manifest.parts.length, 'parts,', manifest.bytes, 'bytes');
