// The encoder reads at most 128 tokens. Keep paragraphs intact when possible,
// with overlap on long runs of text and a hard cap on whitespace-heavy inputs.
const ignored = new Set(('a an and are as at be been by can could did do does for from get give had has have how i if in into is it its may me much my of on or our should tell that the their there these this to us was were what when where which who why will with would you your please file document text').split(' '));
const terms = text => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
  .filter(word => !ignored.has(word)));

export function passages(text) {
  const parts = [];
  let start = 0, line = 1;
  while (start < text.length) {
    const window = text.slice(start, start + 480);
    let end = window.length, overlap = 0;
    const boundary = /\r?\n[ \t]*\r?\n/g;
    for (const match of window.matchAll(boundary)) {
      if (match.index >= 100) {
        end = match.index + match[0].length;
        break;
      }
    }
    if (end === 480 && start + end < text.length) {
      const newline = window.lastIndexOf('\n');
      if (newline >= 240) end = newline + 1;
      else {
        const space = window.lastIndexOf(' ');
        if (space >= 350) end = space + 1;
        overlap = 80;
      }
    }
    const slice = window.slice(0, end);
    const body = slice.trim();
    if (body) {
      const first = line + (slice.slice(0, slice.indexOf(body)).match(/\n/g) || []).length;
      const last = first + (body.match(/\n/g) || []).length;
      parts.push({ body, first, last });
    }
    line += (slice.slice(0, end - overlap).match(/\n/g) || []).length;
    start += end - overlap;
  }
  return parts;
}

// Cache one index in a dedicated worker for follow-up questions on the same file.
export function indexDocument(text, embed) {
  return buildIndex(passages(text), embed);
}

export function indexFiles(files, embed) {
  const chunks = files.flatMap(file => passages(file.text).map(chunk => ({ ...chunk, name: file.name })));
  return buildIndex(chunks, embed, files.length > 1);
}

function buildIndex(chunks, embed, multiple = false) {
  const counts = new Map();
  const vectors = new Map();
  const index = chunks.map(chunk => {
    const words = terms((chunk.name || '') + ' ' + chunk.body);
    for (const word of words) counts.set(word, (counts.get(word) || 0) + 1);
    if (embed && !vectors.has(chunk.body)) vectors.set(chunk.body, embed(chunk.body));
    return { chunk, words, vector: vectors.get(chunk.body) };
  });
  return question => {
    if (!chunks.length) return [];
    const compare = multiple && /\b(compare|contrast|differences?|across|both|all files|versus|vs)\b/i.test(question);
    // An overview is intentionally sampled across the file, not a factual lookup.
    if (/\b(summarize|summarise|summary|overview|main points|key takeaways)\b/i.test(question)) {
      if (multiple) return chunks.filter((c, i) => chunks.findIndex(p => p.name === c.name) === i).slice(0, 3);
      const n = chunks.length;
      return n <= 3 ? chunks : [chunks[0], chunks[Math.floor(n / 2)], chunks[n - 1]];
    }
    const query = terms(question);
    const vector = embed?.(question);
    const weight = term => Math.log(1 + chunks.length / (counts.get(term) || 1));
    const total = [...query].reduce((sum, term) => sum + weight(term), 0) || 1;
    const candidates = [];
    for (const item of index) {
      let keyword = 0, similarity = 0;
      for (const term of query) if (item.words.has(term)) keyword += weight(term) / total;
      if (vector) {
        // Both embeddings have unit length, so the dot product is cosine similarity.
        for (let i = 0; i < vector.length; i++) similarity += vector[i] * item.vector[i];
      }
      if (keyword || similarity >= 0.18) {
        candidates.push({ chunk: item.chunk, score: similarity + 0.45 * keyword ** 2 });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    if (compare) {
      // Take one best passage per file, even for asymmetric vocabulary.
      const best = new Map();
      for (const { chunk } of candidates) if (!best.has(chunk.name)) best.set(chunk.name, chunk);
      for (const chunk of chunks) if (!best.has(chunk.name)) best.set(chunk.name, chunk);
      return [...best.values()].slice(0, 3);
    }
    const results = [];
    for (const { score, chunk } of candidates) {
      if (score < candidates[0].score * 0.65 || results.length === 3) break;
      if (!results.some(r => r.name === chunk.name && r.body === chunk.body)) results.push(chunk);
    }
    return results;
  };
}
