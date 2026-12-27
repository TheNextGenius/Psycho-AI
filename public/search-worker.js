import init, { embed } from './tern_engine.js';
import { indexFiles } from './search.js';

let cached, search;
self.onmessage = async ({ data: { files, question } }) => {
  try {
    await init();
    if (files.length !== cached?.length || files.some((f, i) =>
        f.name !== cached[i].name || f.text !== cached[i].text)) {
      search = indexFiles(files, embed);
      cached = files;
    }
    self.postMessage(search(question));
  } catch {
    self.postMessage(null);
  }
};
