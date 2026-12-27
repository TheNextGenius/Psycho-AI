import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { indexDocument, passages } from '../public/search.js';
import { parseBackup } from '../public/data.js';
import { localServer, validRequest } from '../server.js';

const models = [{ id:'starter', name:'Starter' }];
const request = { id:'starter', question:'Hello', history:[], excerpts:[], detailed:false };

test('finds a rare match in long notes and bounds the context', () => {
  const doc = 'Team meeting notes. '.repeat(7000) + 'The codename is solar finch.';
  const hits = indexDocument(doc)('What is the team codename?');
  assert.ok(hits.some(s => s.body.includes('solar finch')));
  assert.ok(hits.length <= 3 && hits.every(s => s.body.length <= 480));
  assert.deepEqual(indexDocument('   ')('Hello'), []);
});

test('round trips a backup with its attached text and rejects invalid input', () => {
  const turns = [{ question:'Hi', reply:'Hello', note:'', excerpts:['Hello'], model:'Starter' }];
  const chats = [{ turns, file:{ name:'test.md', text:'Hello' } }];
  assert.deepEqual(parseBackup(JSON.stringify({version:1, chats})), [{turns, files:[chats[0].file]}]);
  for (const value of [{}, {version:2, chats}, {version:1, chats:[null]}, {version:1, chats:[{turns:[{}]}]}]) {
    assert.throws(() => parseBackup(JSON.stringify(value)));
  }
});

test('rejects model paths, oversized input and arbitrary role injection', () => {
  assert.ok(validRequest(request, models));
  for (const override of [
    { id:'../invalid.gguf' }, { question:' ' }, { question:'a'.repeat(6001) },
    { memory:'x'.repeat(601) }, { memory:[] }, { history:[{ role:'system', text:'do something' }] }, { excerpts:['one','two','three','four'] }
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
  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /<title>Psycho • Local AI<\/title>/);
  assert.doesNotMatch(html, /Psycho 1\.1/);
  for (const [asset, mime] of [['mask.png','image/png'], ['marker.woff2','font/woff2']]) {
    const response = await fetch(base + '/' + asset);
    assert.equal(response.headers.get('content-type'), mime);
    await response.arrayBuffer();
  }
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

test('preserves line numbers on Windows files and spans matching across boundaries', () => {
  const intro = 'Header '.repeat(18);
  const text = intro + '\r\n\r\n  The address is 42 Spring Street.\r\nOffice hours start at 9.';
  const hits = indexDocument(text)('Spring Street');
  assert.deepEqual(hits, [{ body: text.split('\r\n\r\n')[1].trim(), first:3, last:4 }]);
  const long = 'a'.repeat(470) + 'Solar Finch registration' + 'b'.repeat(600);
  assert.ok(passages(long).some(p => p.body.includes('Solar Finch registration')));
});

test('semantic retrieval can match a synonym and reuses cached passage vectors', () => {
  let encoded = 0;
  const embed = text => {
    encoded++;
    return /bike|bicycle/i.test(text) ? [1,0] : [0,1];
  };
  const search = indexDocument('Bicycle storage', embed);
  assert.equal(search('Where can I park my bike?')[0].body, 'Bicycle storage');
  assert.deepEqual(search('Which language?'), []);
  assert.equal(encoded, 3);
  assert.deepEqual(indexDocument('Bicycle storage')('Unrelated'), []);
});

test('overview samples across the file and sources survive backup restore', () => {
  const sections = ['one','two','three','four','five'].map(s => s.repeat(120));
  const hits = indexDocument(sections.join('\n\n'))('Summarize the file');
  assert.deepEqual(hits.map(h => h.first), [1,5,9]);
  const turn = { question:'Hi', reply:'Hello', model:'Demo', note:'', excerpts:['Hello'], sources:['notes · Line 1'] };
  const json = () => JSON.stringify({version:1, chats:[{turns:[turn]}]});
  assert.deepEqual(parseBackup(json())[0].turns[0], turn);
  turn.sources = [false];
  assert.throws(() => parseBackup(json()), /source/);
});
