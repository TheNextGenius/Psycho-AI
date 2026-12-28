// Compare real generations, bypassing browser shortcuts and local tools.
import { resolve } from 'node:path';
import { createEngine } from '../engine.js';
import { full } from '../model-info.js';
import { baseModel, starterModel } from '../public/data.js';

const tests = [
  // Question, required content, optional exact format, optional context.
  ['Tell me your name and nothing else.', /\bPsycho\b/i, /^Psycho[.!]?$/i],
  ['In one word, who are you?', /\bPsycho\b/i, /^Psycho[.!]?$/i],
  ['What is the capital of Germany? Just one word.', /\bBerlin\b/i, /^Berlin[.!]?$/i],
  ['What is the capital of Japan? Answer in one word.', /\bTokyo\b/i, /^Tokyo[.!]?$/i],
  ['How many sides does a triangle have? Digits only.', /\b(3|three)\b/i, /^3$/],
  ['Which is bigger, 27 or 82? Just the number.', /\b82\b/, /^82$/],
  ['Which planet is known as the Red Planet? One word.', /\bMars\b/i, /^Mars[.!]?$/i],
  ['Who wrote Hamlet?', /\bShakespeare\b/i],
  ['Who developed the theory of relativity?', /\bEinstein\b/i],
  ['What is the internal codename?', /orbit wren/i, null, { excerpts: ['The internal codename is Orbit Wren.'] }],
  ['What date does the event start?', /unknown|not (been )?(given|provided|mentioned|specified|stated)|doesn.t (give|specify|say|mention)|missing|cannot determine|unspecified|unclear/i,
    null, { excerpts: ['The venue seats 300 guests.'] }],
  ['Which language do I prefer?', /\bRust\b/i, null, { memory: 'I prefer Rust for new projects.' }]
];

const engine = await createEngine({ adapter: process.argv[2] && resolve(process.argv[2]) });
try {
  const variants = [baseModel, starterModel];
  if (engine.models.some(m => m.id === full.id)) variants.push(full);
  for (const { id } of variants) {
    let content = 0, exact = 0;
    for (const [question, expected, format, context] of tests) {
      let text = '';
      await engine.answer({ id, question, history: [], excerpts: [], detailed: false, ...context },
        AbortSignal.timeout(90000), token => { text += token; });
      const found = expected.test(text);
      const passed = found && (!format || format.test(text.trim()));
      if (found) content++;
      if (passed) exact++;
      console.log(passed ? 'PASS' : found ? 'FORMAT' : 'MISS', question, JSON.stringify(text.slice(0, 180)));
    }
    console.log(id, 'Content matches', content, 'All requirements', exact, 'Total', tests.length);
  }
} finally {
  await engine.close();
}
