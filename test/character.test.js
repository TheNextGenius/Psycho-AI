import test from 'node:test';
import assert from 'node:assert/strict';
import { directAnswer } from '../public/voice.js';
import { systemVoice } from '../character.js';
import { indexFiles } from '../public/search.js';
import { parseBackup, saveChats, serialize } from '../public/data.js';

const files = [
  {name:'first.md',text:'The team will meet on Friday.'},
  {name:'second.txt',text:'The team will meet on Monday.'},
  {name:'third.txt',text:'This is the final schedule. The team will meet on Tuesday.'}
];
const turns = [{question:'Day?',model:'Psycho 1.1',note:'',reply:'Friday.',excerpts:[]}];

test('identity and memory responses do not intercept substantive questions', () => {
  for (const question of ['Who are you?', 'What is your name?', 'Introduce yourself']) {
    assert.equal(directAnswer(question, 'Psycho 1.1', ''), '');
  }
  assert.match(directAnswer('What model are you?', 'Demo', ''), /Demo/);
  assert.match(directAnswer('What do you remember about me?', 'Demo', 'I prefer Rust.'), /Rust/);
  assert.equal(directAnswer('Hey Psycho, write a haiku', 'Demo', ''), '');
  assert.match(directAnswer('What is my name?', 'Demo', ''), /don’t have your name/);
});

test('the system voice keeps memory out of evidence requests', () => {
  const options = { modelName:'Demo', memory:'I prefer Rust.' };
  assert.match(systemVoice(options), /Rust/);
  assert.doesNotMatch(systemVoice({...options, grounded:true}), /Rust/);
  assert.match(systemVoice({...options, grounded:true}), /evidence/);
});

test('compare and overview preserve the three distinct files and source lines', () => {
  const search = indexFiles(files);
  for (const question of ['Compare the meeting days', 'Overview of the files']) {
    const matches = search(question);
    assert.deepEqual(matches.map(m => m.name).sort(), files.map(f => f.name));
    assert.ok(matches.every(m => m.first === 1));
  }
  assert.equal(search('Friday')[0].name,'first.md');
  assert.deepEqual(search('Unrelated'), []);
});

test('migrate legacy data, save, then reopen without losing attachments', () => {
  const storage = {setItem(key, value) { this[key] = value; }};
  const legacy = JSON.stringify({version:1, chats:[{turns,file:files[0]}]});
  const migrated = parseBackup(legacy);
  migrated[0].files.push(files[1]);
  saveChats(storage,migrated);
  assert.deepEqual(parseBackup(storage.psycho), [{turns,files:files.slice(0,2)}]);
  assert.equal(JSON.parse(storage.psycho).version, 2);
});

test('failed migrations and quota failures preserve the previous saved value', () => {
  const original = JSON.stringify({version:1, chats:[{turns,file:files[0]}]});
  const storage = {psycho:original,setItem() { throw Error('quota'); }};
  assert.throws(() => saveChats(storage,parseBackup(original)), /quota/);
  assert.throws(() => saveChats(storage,[{turns,files:[...files,files[0]]}]), /files/);
  assert.equal(storage.psycho,original);
  assert.throws(() => parseBackup(serialize([{turns,files:[files[0],files[0]]}])),/files/);
});
