export const starterModel = { id: 'psycho-1.1', name: 'Psycho 1.1' };
export const baseModel = { id: 'psycho-base', name: 'Psycho 1.1 · Base' };

export const maxFiles = 3;

export function serialize(chats) {
  return JSON.stringify({ version: 2, chats });
}

// Decode legacy data in memory. Replace the saved value only on a valid,
// atomic setItem. A failed import or quota error leaves the old bytes intact.
export function saveChats(storage, chats) {
  const value = serialize(chats);
  parseBackup(value);
  storage.setItem('psycho', value);
}

export function parseBackup(json) {
  const backup = JSON.parse(json);
  const str = (x, max) => typeof x === 'string' && x.length <= max;
  if (![1, 2].includes(backup?.version) || !Array.isArray(backup.chats)) throw Error('Unknown backup format.');
  for (const chat of backup.chats) {
    if (!Array.isArray(chat?.turns) || !chat.turns.length) throw Error('Invalid chat.');
    if (backup.version === 1 && chat.file != null) {
      chat.files = [chat.file];
      delete chat.file;
    }
    if (chat.file != null || (chat.files !== undefined && (!Array.isArray(chat.files) ||
        chat.files.length > maxFiles || chat.files.some(f => !str(f?.name, 255) || !str(f.text, 200000)) ||
        new Set(chat.files.map(f => f.name)).size !== chat.files.length))) throw Error('Invalid files.');
    for (const turn of chat.turns) {
      if (!str(turn?.question, 6000) || !str(turn.reply, 12000) || !str(turn.model, 255) ||
          !str(turn.note, 500) || !Array.isArray(turn.excerpts) ||
          turn.excerpts.length > 3 || !turn.excerpts.every(s => str(s, 900))) throw Error('Invalid message.');
      if (turn.local !== undefined && typeof turn.local !== 'boolean') throw Error('Invalid message flag.');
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

export const memoryLimit = 600;
const memoryKey = 'psycho.memory';

export function loadMemory(storage) {
  return (storage.getItem(memoryKey) || '').slice(0, memoryLimit).trim();
}

export function saveMemory(storage, value) {
  if (value.length > memoryLimit) throw Error('Memory full.');
  if (value) storage.setItem(memoryKey, value);
  else storage.removeItem(memoryKey);
  if (loadMemory(storage) !== value) throw Error('Could not verify memory.');
}
