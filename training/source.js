import { join } from 'node:path';
import { install } from '../download.js';
import manifest from './source.json' with { type: 'json' };

const folder = join(import.meta.dirname, '..', 'models', 'source');
let token;
for (const [name, spec] of Object.entries(manifest.files)) {
  await install(join(folder, name), spec, async () => {
    if (!token) {
      const auth = await fetch('https://auth.docker.io/token?service=registry.docker.io&scope=repository:' + manifest.registry + ':pull');
      if (!auth.ok) throw Error('Docker Hub authentication failed: ' + auth.status);
      token = (await auth.json()).token;
    }
    return fetch('https://registry-1.docker.io/v2/' + manifest.registry + '/blobs/sha256:' + spec.sha256,
      { headers: { Authorization: 'Bearer ' + token } });
  });
  console.log('Verified', name);
}
