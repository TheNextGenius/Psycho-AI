import init, { embed } from './tern_engine.js';
import { indexDocument } from './search.js';

let cachedText, search;
self.onmessage = async ({ data: { text, question } }) => {
  try {
    await init();
    if (text !== cachedText) {
      search = indexDocument(text, embed);
      cachedText = text;
    }
    self.postMessage(search(question));
  } catch {
    self.postMessage(null);
  }
};
