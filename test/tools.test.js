import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, isArithmetic } from '../public/calculator.js';
import { lookupWikipedia } from '../public/wikipedia.js';
import { parseBackup } from '../public/data.js';

test('calculator keeps fractions and decimals exact', () => {
  for (const [input, expected] of [
    ['0.1 + 0.2', '0.3'], ['1/3 * 3', '1'], ['18% of 250', '45'],
    ['(8 − 2) × 4 ÷ 3', '8'], ['2^3^2', '512'], ['2^-3', '0.125'],
    ['-2^2', '-4'], ['9007199254740993+2', '9007199254740995'], ['.5 + .05', '0.55']
  ]) {
    assert.ok(isArithmetic(input));
    assert.equal(calculate(input), expected);
  }
  assert.match(calculate('2/6'), /^1\/3 +≈ +0\.333/);
  assert.equal(isArithmetic('Explain 5 + 7'), false);
});

test('invalid, unbounded, and non-arithmetic expressions fail safely', () => {
  for (const expression of ['1/0', '(2+3', '2+2)', '2 4', '0^0', '2^101',
    '4^.5', '3'.repeat(241), '(10^99)^100', 'alert(1)', '2 + ', '3!']) {
    assert.throws(() => calculate(expression));
  }
});

test('Wikipedia requests send only the selected topic with fixed provider parameters', async t => {
  const query = 'Mars & Venus?';
  const signal = new AbortController().signal;
  const stub = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.origin + url.pathname, 'https://en.wikipedia.org/w/api.php');
    assert.equal(url.searchParams.get('gsrsearch'), query);
    assert.equal(url.searchParams.get('explaintext'), '1');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.redirect, 'error');
    return Response.json({ query: { pages: [
      { index:2, pageid:5, title:'Venus', extract:'Second.' },
      { index:1, pageid:7, title:'Mars', extract:'First.' },
      { index:0, pageid:0, title:'Invalid', extract:'Ignore' }
    ] } });
  });
  await assert.rejects(lookupWikipedia('x'.repeat(301), signal));
  assert.equal(stub.mock.callCount(), 0);
  assert.deepEqual(await lookupWikipedia(query, signal), [
    { id:7, title:'Mars', text:'First.' }, { id:5, title:'Venus', text:'Second.' }
  ]);
});

test('unavailable and empty Wikipedia responses are distinct', async t => {
  const signal = new AbortController().signal;
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({batchcomplete:true}));
  assert.deepEqual(await lookupWikipedia('unknown topic', signal), []);
  mock.mock.mockImplementation(async () => new Response(null, {status:429}));
  await assert.rejects(lookupWikipedia('Mars', signal), /unavailable/);
});

test('backups only accept valid Wikipedia IDs paired with sources', () => {
  const turn = {tool:'wiki', model:'Demo', question:'Topic', reply:'Summary', note:'',
    sources:['Article'], excerpts:['A source'], pageIds:[23]};
  const restore = () => parseBackup(JSON.stringify({ version:1, chats:[{turns:[turn]}] }));
  assert.deepEqual(restore()[0].turns[0], turn);
  for (const ids of [[-1], ['https://example.org'], [1,2], []]) {
    turn.pageIds = ids;
    assert.throws(restore, /reference/);
  }
});
