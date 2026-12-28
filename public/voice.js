import { memoryLimit } from './data.js';

// These commands run only in ordinary chat, never on files or retrieved text.
function withoutGreeting(text) {
  return text.trim().replace(/^(?:hey|hi|hello|ok(?:ay)?|alright|please|pls)\b[\s,.!]+(?=\w)/i, '');
}

function clean(text) {
  return withoutGreeting(text).replace(/[.!?…]+$/, '').trim();
}

function keyFor(text) {
  return clean(text).toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ')
    .replace(/\bu\b/g, 'you').replace(/^whts\b/, 'whats').replace(/,? (please|pls)$/, '');
}

function clockAnswer(key, now) {
  const request = key.replace(/^(?:(?:can|could) you )?(?:tell|give|show) me /, '')
    .replace(/ (?:right now|now|rn|for me|here)$/, '');
  if (/^(?:(?:what is|whats) )?(?:(?:the|my) )?(?:(?:current|local) )?tim(?:e|ing)$|^what time is it$/.test(request)) {
    return 'It’s ' + new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(now) + ' on your device.';
  }
  if (/^(?:(?:what is|whats) )?(?:the |todays |current )?date(?: today)?$|^what (?:day|date) is (?:it|today)(?: today)?$/.test(request)) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(now);
  }
  return '';
}

// Only standalone declarations can supply a name. Never infer it from an assistant reply.
function declaredName(text) {
  if (/\?\s*$/.test(text)) return '';
  const name = clean(text).match(/^(?:my name is|call me)\s+([\p{L}][\p{L}\p{M}’'-]*(?: [\p{L}][\p{L}\p{M}’'-]*){0,5})$/iu)?.[1];
  return name && !/\b(?:and|but|or|if|not|when|what|please|tomorrow|later|tonight|back|on|at)\b/i.test(name) ? name : '';
}

const creator = /^i (?:created?|made|built) (?:you|psycho)$/i;

function noteRequest(text) {
  // A question about remembering, a quote or a pasted example isn't a save command.
  if (/\?\s*$|[\r\n]/.test(text)) return '';
  return withoutGreeting(text).match(/^(?:i want (?:you|u) to |please )?remember (?:that |(?=my name is |i (?:created|made|built) you\b))(.+)$/i)?.[1]?.trim() || '';
}

function statements(text) {
  return text.split(/(?:[.!…]+\s*|[\n,]\s*|\s+and\s+)(?:and\s+)?(?=(?:my name is|call me|i (?:created?|made|built))\s)/i);
}

function profile(text) {
  const parts = statements(text).flatMap(s => s.split(/\n+|[.!…]+\s+/));
  return {
    name: parts.map(declaredName).filter(Boolean).at(-1) || '',
    created: parts.some(s => creator.test(clean(s)))
  };
}

function remember(note, memory, save) {
  const facts = statements(note);
  const personal = facts.every(s => declaredName(s) || creator.test(clean(s)));
  const { name, created } = personal ? profile(note) : {};
  const lines = memory ? memory.split('\n') : [];
  if (name && profile(memory).name !== name) {
    // Replace only dedicated name lines. Preserve hand-written notes verbatim.
    for (let i = lines.length - 1; i >= 0; i--) {
      if (declaredName(lines[i])) lines.splice(i, 1);
    }
    lines.push('My name is ' + name + '.');
  }
  if (created && !profile(memory).created) lines.push('I created Psycho.');
  if (!personal && !lines.includes(note)) lines.push(note);
  const next = lines.join('\n');
  if (next.length > memoryLimit) return 'That won’t fit. Shorten the note or make room in Memory.';
  try {
    save(next);
  } catch {
    return 'I couldn’t save that in this browser. Check Memory and your available storage.';
  }
  return 'Saved in Memory on this browser.' + (name ? ' Your name is ' + name + '.' : '') +
    (created ? ' You told me you created Psycho.' : '');
}

function chatProfile(history, memory) {
  const facts = profile(memory);
  const savedName = facts.name;
  for (const [question] of history) {
    const note = noteRequest(question);
    // Read saved names only from current Memory, even when viewing an older chat.
    if (note && profile(note).name) facts.name = savedName;
    if (!question.endsWith('?') && creator.test(clean(question))) facts.created = true;
    facts.name = declaredName(question) || facts.name;
  }
  return facts;
}

export function directAnswer(question, model, memory = '', { history = [], now = new Date(), save } = {}) {
  const key = keyFor(question);
  const clock = clockAnswer(key, now);
  if (clock) return clock;
  if (/^(?:can|do|will) you remember (?:everything|every (?:single )?things?|all (?:of )?(?:this|our chats|my messages))$/.test(key)) {
    return 'I use recent messages in this chat. I can miss older details. To keep a note across chats in this browser, say “Remember that…” or open Memory.';
  }
  if (/^(what do you remember( about me)?|show (my |your )?memory)$/.test(key)) {
    return memory ? 'Here’s what you put on record.\n\n' + memory
      : 'Nothing on record. Say “Remember that…” or open Memory to save a note.';
  }
  const note = noteRequest(question);
  if (note) return save ? remember(note, memory, save) : 'Open Memory to save this note.';
  const name = declaredName(question);
  if (name) return 'Got it, ' + name + '. I’ll use that name in this chat.';
  const facts = chatProfile(history, memory);
  if (/^(?:(?:whats|what is|do you (?:know|remember)|tell me) my name|who am i|my name)$/.test(key)) {
    return facts.name ? 'Your name is ' + facts.name + '.' : 'I don’t have your name. What should I call you?';
  }
  if (facts.name && /^(?:whats your name|what is your name|who are you|who am i and who are you|(?:whats|what is) my name and yours)$/.test(key)) {
    return 'I’m Psycho. You’re ' + facts.name + '.';
  }
  if (creator.test(key) && !question.endsWith('?')) {
    if (profile(memory).created) return 'I have that in Memory' + (facts.name ? ', ' + facts.name : '') + '.';
    return 'You’re saying you created Psycho. I’ll keep that in this chat.';
  }
  if (/^who (?:created|made|built) (?:you|psycho)$/.test(key)) {
    return facts.created ? 'You told me you created Psycho' + (facts.name ? ', ' + facts.name : '') + '.'
      : 'Psycho is a project by TheNextGenius on GitHub.';
  }
  if (/^(hi|hey|hello|yo)(,? psycho)?$/.test(key) || key === 'psycho') {
    return 'I’m listening. Give me the messy version. We’ll sort out what matters.';
  }
  if (/^(what model are you( using)?|which model are you( using)?|what is your model)$/.test(key)) {
    return 'I’m Psycho. I’m running ' + model + '.';
  }
  if (/^(thanks|thank you|thanks psycho)$/.test(key)) return 'Anytime. What’s next?';
  return '';
}

// Keep dedicated identity notes away from unrelated prompts. In particular,
// a user's “My name is …” must never reach the system prompt in the first person.
export function modelMemory(question, memory, history) {
  const other = memory.split(/\n|(?<=[.!…]) +/).filter(line => !declaredName(line) && !creator.test(clean(line)));
  const preferences = other.join('\n');
  if (!/\b(?:my|me|mine|i|creator|created|built|author)\b/i.test(question)) return preferences;
  const { name, created } = chatProfile(history, memory);
  if (name) other.push('User name: ' + name);
  if (created) other.push('The user says they created Psycho.');
  const notes = other.join('\n').trim();
  return notes.length <= memoryLimit ? notes : preferences;
}

// A long, substantially identical prose answer to a different question can trap
// a small model in a loop. Compare word pairs so a shared topic alone won't count.
function phrases(text) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  if (words.length < 12 || text.includes('`')) return new Set();
  return new Set(words.slice(1).map((word, i) => words[i] + ' ' + word));
}

export function isEcho(question, reply, history) {
  if (!history.length || /\b(?:repeat|again|quote|verbatim|copy|recite|continue)\b/i.test(question)) return false;
  const current = phrases(reply);
  if (!current.size) return false;
  return history.some(([previous, answer]) => {
    if (keyFor(previous) === keyFor(question)) return false;
    const prior = phrases(answer);
    let matches = 0;
    for (const phrase of prior) if (current.has(phrase)) matches++;
    return matches >= 0.75 * Math.max(current.size, prior.size);
  });
}

export function modelHistory(history) {
  // Recognize local commands from older app versions too. Never replay a save.
  const turns = history.filter(([question]) => !directAnswer(question, '', ''));
  return turns.filter(([question, reply], i) =>
    !isEcho(question, reply, turns.filter((_, j) => i !== j)));
}
