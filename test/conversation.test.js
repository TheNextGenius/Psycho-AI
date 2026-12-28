import test from 'node:test';
import assert from 'node:assert/strict';
import { directAnswer, modelHistory, modelMemory, isEcho } from '../public/voice.js';
import { loadMemory, saveMemory } from '../public/data.js';

function chat(initial = '') {
  const store = new Map([['psycho.memory', initial]]);
  const storage = {
    getItem: key => store.get(key), setItem: (key, value) => store.set(key, value),
    removeItem: key => store.delete(key)
  };
  const history = [];
  const save = value => saveMemory(storage, value);
  const memory = () => loadMemory(storage);
  const ask = question => {
    const answer = directAnswer(question, 'Psycho 1.1', memory(), { history, save });
    history.push([question, answer]);
    return answer;
  };
  return { ask, memory, history, save, storage };
}

test('the user, creator claim and assistant remain separate across topics and reloads', () => {
  const { ask, memory, history } = chat('I prefer Rust.');
  assert.match(ask('Alright can u remember every single things?'), /recent messages/);
  assert.equal(memory(), 'I prefer Rust.');
  const q = 'Okay I want u to remember that I create you.. and my name Is Alex Reid';
  assert.match(ask(q), /Saved.*Your name is Alex Reid/);
  const saved = memory();
  ask(q);
  assert.equal(memory(), saved);
  assert.match(ask('I created you'), /in Memory, Alex Reid/);
  assert.match(ask('Hey whts the timing'), /on your device/);
  assert.equal(ask('what’s my name?'), 'Your name is Alex Reid.');
  assert.match(ask('Who created you?'), /You told me.*Alex Reid/);
  assert.equal(ask('What’s your name?'), 'I’m Psycho. You’re Alex Reid.');
  assert.equal(memory(), 'I prefer Rust.\nMy name is Alex Reid.\nI created Psycho.');
  assert.equal(chat(memory()).ask('who am i?'), 'Your name is Alex Reid.');
  assert.doesNotMatch(chat().ask('Who created you?'), /Alex Reid|You told/);
  assert.equal(ask('What is the capital of Japan?'), '');
  assert.deepEqual(modelHistory(history.slice(0, 6)), []);
});

test('clock reads local date and time on demand and leaves other timing questions alone', () => {
  for (const now of [new Date(2026, 0, 12, 23, 59), new Date(2026, 0, 13, 0, 1)]) {
    const ask = q => directAnswer(q, 'Demo', '', { now });
    for (const q of ['Hey whts the timing', 'what time is it?', 'What’s the time now?', 'tell me the current time', 'Time?']) {
      assert.ok(ask(q).includes(new Intl.DateTimeFormat(undefined, { timeStyle:'short' }).format(now)), q);
    }
    assert.equal(ask('What’s today’s date?'), new Intl.DateTimeFormat(undefined, { dateStyle:'full' }).format(now));
    for (const q of ['What time is it in London?', 'What’s the timing of the race?', 'Explain timing', 'When is my meeting?']) {
      assert.equal(ask(q), '', q);
    }
  }
});

test('only explicit save commands persist, and an ordinary introduction stays in its chat', () => {
  const { ask, memory, history } = chat();
  history.push(['Hi', 'Your name is Mallory.']);
  assert.doesNotMatch(ask('Who am I?'), /Mallory/);
  for (const q of ['Do you remember that my name is Sam?', 'Don’t remember that I work here.',
    'Translate "Remember that I like skiing"', 'Remember that day?', 'Remember that I like\nmy name is Eva',
    'My name is Eva?', 'I created you']) ask(q);
  assert.match(ask('My name is Zoë O’Neil.'), /Zoë O’Neil/);
  assert.equal(ask('do u remember my name?'), 'Your name is Zoë O’Neil.');
  assert.match(ask('who created you?'), /You told me.*Zoë/);
  assert.equal(memory(), '');
  assert.doesNotMatch(chat(memory()).ask('who am i?'), /Zoë/);
});

test('retries, corrections and clearing preserve user control over notes', () => {
  const { ask, memory, save } = chat('I like tea.');
  ask('Remember that I live in Delft.');
  ask('Remember that I live in Delft.');
  ask('Remember my name is Otto.');
  ask('Remember my name is Otto.');
  ask('Remember that my name is Åsa-Li.');
  assert.equal(memory(), 'I like tea.\nI live in Delft.\nMy name is Åsa-Li.');
  assert.match(ask('what is my name?'), /Åsa-Li/);
  save('');
  assert.doesNotMatch(ask('What is my name?'), /Otto|Åsa/);
  assert.equal(memory(), '');
});

test('storage failures and overflow never get a success message', () => {
  const { ask, memory, storage } = chat('Existing note.');
  assert.match(ask('Remember that ' + 'x'.repeat(600)), /won’t fit/);
  storage.setItem = () => { throw Error('quota'); };
  assert.match(ask('Remember that my name is Mia'), /couldn’t save/);
  storage.setItem = () => {};
  assert.match(ask('Remember that I like green'), /couldn’t save/);
  assert.equal(memory(), 'Existing note.');
});

test('looping replies drop out of context without editing the transcript or losing normal follow-ups', () => {
  const repeated = 'A long generic answer that rambles about the same old topic without saying anything useful.';
  const history = [['Explain a compiler', 'A compiler translates source code.'],
    ['Why?', repeated], ['New topic', repeated + ' Really!'], ['What time is it?', repeated]];
  assert.deepEqual(modelHistory(history), history.slice(0, 1));
  assert.equal(history.length, 4);
  assert.ok(isEcho('Next question', repeated.toUpperCase(), history));
  assert.ok(!isEcho('Repeat that verbatim', repeated, history));
  assert.ok(!isEcho('Why?', repeated, [history[1]]));
  assert.ok(!isEcho('What else?', 'Paris', [['Capital?', 'Paris']]));
  assert.ok(!isEcho('Write a program', '`' + repeated + '`', history));
});

test('keep first-person identity notes out of unrelated model prompts', () => {
  const notes = 'My name is Sam.\nI created Psycho.\nI prefer Rust.';
  assert.equal(modelMemory('What is the capital of Japan?', notes, []), 'I prefer Rust.');
  assert.equal(modelMemory('Discuss geography', 'Call me Mel. I prefer Rust.', []), 'I prefer Rust.');
  const context = modelMemory('Make me a name tag', notes, []);
  assert.match(context, /User name: Sam/);
  assert.doesNotMatch(context, /My name is|I created/);
  assert.match(modelMemory('Write my name in a poem', '', [['My name is Nia', 'Okay']]), /Nia/);
});
