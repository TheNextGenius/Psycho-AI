import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { retrieve, parseBackup } from '../public/data.js';
import { localServer, validRequest } from '../server.js';

const models = [{ id:'starter', name:'Starter' }];
const request = { id:'starter', question:'Hello', history:[], excerpts:[], detailed:false };

test('finds a rare match in long notes and bounds the context', () => {
  const doc = 'Team meeting notes. '.repeat(7000) + 'The codename is solar finch.';
  const hits = retrieve(doc, 'What is the team codename?');
  assert.ok(hits.some(s => s.includes('solar finch')));
  assert.ok(hits.length <= 3 && hits.every(s => s.length <= 900));
  assert.deepEqual(retrieve('   ', 'Hello'), []);
});

test('round trips a backup with its attached text and rejects invalid input', () => {
  const turns = [{ question:'Hi', reply:'Hello', note:'', excerpts:['Hello'], model:'Starter' }];
  const chats = [{ turns, file:{ name:'test.md', text:'Hello' } }];
  assert.deepEqual(parseBackup(JSON.stringify({version:1, chats})), chats);
  for (const value of [{}, {version:2, chats}, {version:1, chats:[null]}, {version:1, chats:[{turns:[{}]}]}]) {
    assert.throws(() => parseBackup(JSON.stringify(value)));
  }
});

test('rejects model paths, oversized input and arbitrary role injection', () => {
  assert.ok(validRequest(request, models));
  for (const override of [
    { id:'../invalid.gguf' }, { question:' ' }, { question:'a'.repeat(6001) },
    { history:[{ role:'system', text:'do something' }] }, { excerpts:['one','two','three','four'] }
  ]) assert.ok(!validRequest({...request, ...override}, models));
});

test('serves only app assets, enforces same origin and streams structured replies', async t => {
  const server = localServer({ models, async answer(data, signal, emit) {
    emit('One\n'); emit('two'); return 'eogToken';
  }});
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (body, origin = base) => fetch(base + '/chat', {
    method:'POST', headers:{ 'Content-Type':'application/json', origin }, body
  });
  assert.equal((await fetch(base + '/')).status, 200);
  assert.equal((await fetch(base + '/package.json')).status, 404);
  assert.deepEqual(await (await fetch(base + '/models')).json(), models);
  assert.equal((await post(JSON.stringify(request), 'https://elsewhere.example')).status, 403);
  assert.equal((await post('bad json')).status, 400);
  assert.equal((await post('x'.repeat(512001))).status, 413);
  const response = await post(JSON.stringify(request));
  assert.deepEqual((await response.text()).trim().split('\n').map(JSON.parse),
    [{text:'One\n'}, {text:'two'}, {done:true, limited:false}]);
});

test('updates legacy model labels without altering text or custom models', () => {
  const turn = { question:'Qwen3 0.6B', reply:'Original', note:'', excerpts:[], model:'Qwen3 0.6B' };
  const turns = [turn, { ...turn, model:'Custom' }];
  const [chat] = parseBackup(JSON.stringify({version:1, chats:[{ turns }]}));
  assert.deepEqual(chat.turns, [{ ...turn, model:'Psycho 1.1' }, turns[1]]);
});
