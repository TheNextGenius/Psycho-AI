import { createEngine } from './engine.js';
import assert from 'node:assert/strict';

const engine = await createEngine();
try {
  const id = engine.models[0].id;
  for (const [question, excerpts, expected, history = []] of [
    ['Tell me your name and nothing else.', [], /^Psycho[.!]?\s*$/i],
    ['What is the capital of Japan? Answer in one word.', [], /Tokyo/i],
    ['What is the project codename?', ['The project codename is Solar Finch.'], /solar finch/i],
    ["What color did I choose?", [], /teal/i, [["I chose teal.", "Understood."]]]
  ]) {
    let answer = '';
    const reason = await engine.answer({ id, question, history, excerpts },
      new AbortController().signal, chunk => { answer += chunk; });
    console.log({ question, answer, reason });
    assert.match(answer, expected);
  }
} finally {
  await engine.close();
}
