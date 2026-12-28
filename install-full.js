import { join } from 'node:path';
import { full } from './model-info.js';
import { install } from './download.js';

console.log('Checking ' + full.name + '. The download is about 1.2 GB.');
await install(join(import.meta.dirname, 'models', full.id), full, () => fetch(full.url));
console.log('Verified. Restart Psycho and select ' + full.name + '.');
