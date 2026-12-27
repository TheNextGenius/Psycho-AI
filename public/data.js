export const starterModel = { id: 'psycho-1.1', name: 'Psycho 1.1' };

// Keep whole files in the browser. Rank overlapping excerpts so a match
// near a boundary still has surrounding context.
export function retrieve(text, prompt) {
  const words = s => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const terms = new Set(words(prompt).filter(word => word.length > 2));
  const chunks = [];
  const counts = new Map();
  for (let start = 0; start < text.length; start += 720) {
    const body = text.slice(start, start + 900).trim();
    if (body) {
      const hits = new Set(words(body).filter(word => terms.has(word)));
      for (const term of hits) counts.set(term, (counts.get(term) || 0) + 1);
      chunks.push({ body, hits, start });
    }
    if (start + 900 >= text.length) break;
  }
  for (const chunk of chunks) {
    chunk.score = [...chunk.hits].reduce((sum, t) => sum + Math.log(1 + chunks.length / counts.get(t)), 0);
  }
  return chunks.sort((a, b) => b.score - a.score).slice(0, 3)
    .sort((a, b) => a.start - b.start).map(chunk => chunk.body);
}

export function parseBackup(json) {
  const backup = JSON.parse(json);
  const str = (x, max) => typeof x === 'string' && x.length <= max;
  if (backup?.version !== 1 || !Array.isArray(backup.chats)) throw Error('Unknown backup format.');
  for (const chat of backup.chats) {
    if (!Array.isArray(chat?.turns) || !chat.turns.length ||
      (chat.file != null && (!str(chat.file.name, 255) || !str(chat.file.text, 200000)))) {
      throw Error('Invalid chat.');
    }
    for (const turn of chat.turns) {
      if (!str(turn?.question, 6000) || !str(turn.reply, 12000) || !str(turn.model, 255) ||
          !str(turn.note, 500) || !Array.isArray(turn.excerpts) ||
          turn.excerpts.length > 3 || !turn.excerpts.every(s => str(s, 900))) throw Error('Invalid message.');
      // Migrate label metadata without changing the conversation itself.
      if (turn.model === 'Qwen3 0.6B') turn.model = starterModel.name;
    }
  }
  return backup.chats;
}
