export const starterModel = { id: 'psycho-1.1', name: 'Psycho 1.1' };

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
      if (turn.sources !== undefined && (!Array.isArray(turn.sources) ||
          turn.sources.length !== turn.excerpts.length ||
          !turn.sources.every(s => str(s, 320)))) throw Error('Invalid source labels.');
      if (turn.tool !== undefined && !['calculator', 'wiki'].includes(turn.tool)) {
        throw Error('Invalid tool.');
      }
      if (turn.pageIds !== undefined && (turn.tool !== 'wiki' || !turn.sources ||
          !Array.isArray(turn.pageIds) || turn.pageIds.length !== turn.excerpts.length ||
          !turn.pageIds.every(id => Number.isSafeInteger(id) && id > 0))) {
        throw Error('Invalid Wikipedia reference.');
      }
      // Migrate label metadata without changing the conversation itself.
      if (turn.model === 'Qwen3 0.6B') turn.model = starterModel.name;
    }
  }
  return backup.chats;
}
