import './wave.js';
import { indexDocument } from './search.js';
import { parseBackup, starterModel } from './data.js';

const $ = selector => document.querySelector(selector);
const icons = {
  plus:'M12 5v14M5 12h14', x:'M6 6l12 12M18 6L6 18',
  search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
  box:'M3 4h18v5H3zM5 9v11h14V9m-9 4h4',
  settings:'M9 4l1-2h4l1 2 3 2 2 .1 2 4-2 2v2l1 2-2 3h-3l-2 1-1 2h-3l-1-2-2-1H4l-2-4 2-2v-2L2 9l2-4h3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  sidebar:'M5 3.5h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2v-13q0-2 2-2M9 4v16',
  down:'M6 9l6 6 6-6', sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11Z',
  clip:'M20 11l-9 9a5.5 5.5 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
  sliders:'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0M17 17a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0',
  arrow:'M12 20V4m-7 7 7-7 7 7', stop:'M6 6h12v12H6z',
  code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  bulb:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4',
  book:'M12 6C9 4 6 4 2 4v14q6 0 10 2 4-2 10-2V4q-6 0-10 2v14',
  plan:'M10 6h11m-11 6h11m-11 6h11M2 6l1.5 1.5L6 4.5M2 12l1.5 1.5L6 10.5M2 18l1.5 1.5L6 16.5',
  lock:'M6 10h12q1 0 1 2v7q0 2-2 2H7q-2 0-2-2v-7q0-2 1-2M8 10V7a4 4 0 1 1 8 0v3',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M8 13h8m-8 4h5',
  trash:'M4 6h16m-14 0 1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
  copy:'M9 9h12v12H9zM6 15H3V3h12v3',
  retry:'M4 10a8 8 0 1 1 1 7m-1-7V4m0 6h6'
};

function icon(node, name) {
  node.querySelector(':scope > svg')?.remove();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[name]);
  svg.append(path);
  node.prepend(svg);
}
document.querySelectorAll('[data-icon]').forEach(node => icon(node, node.dataset.icon));

const input = $('#prompt'), stage = $('#stage'), dialog = $('dialog'), content = $('#content');
let chats = [], chat = { turns: [] }, models = [], model, request, timer;
let detailed = localStorage.detail === 'true';

function add(parent, tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}
function button(parent, label, action, symbol) {
  const btn = add(parent, 'button', label);
  btn.onclick = action;
  if (symbol) icon(btn, symbol);
  return btn;
}
function notify(text) {
  clearTimeout(timer);
  const toast = $('#toast');
  toast.textContent = text;
  toast.hidden = false;
  timer = setTimeout(() => toast.hidden = true, 4000);
}
function modal(title) {
  $('h2').textContent = title;
  content.replaceChildren();
  dialog.showModal();
}
$('#close').onclick = () => dialog.close();
dialog.onclick = e => { if (e.target === dialog && !dialog.matches(':hover')) dialog.close(); };
function serialize(items) { return JSON.stringify({ version: 1, chats: items }); }
function save(items = chats) {
  localStorage.setItem('psycho', serialize(items));
}
function persist() {
  try { save(); }
  catch { notify('Storage full. Export a backup before leaving this page.'); }
}
try { if (localStorage.psycho) chats = parseBackup(localStorage.psycho); }
catch { notify('Cannot read saved chats. Check your backup.'); }

function menu(parent, items) {
  parent.replaceChildren();
  if (!items.length) add(parent, 'p', parent === $('#recent') ? 'No chats yet' : 'No matching chats', 'empty');
  items.forEach(item => {
    const row = add(parent, 'div', '', item === chat ? 'row selected' : 'row');
    const title = item.turns[0].question;
    button(row, title, () => select(item)).title = title;
    const remove = button(row, '', () => {
      if (request) return notify('Stop the reply before deleting a chat.');
      if (!confirm('Delete this chat and its attached file from this browser?')) return;
      chats = chats.filter(c => c !== item);
      persist();
      dialog.close();
      if (chat === item) select();
      else menu($('#recent'), chats);
    }, 'trash');
    remove.className = 'icon';
    remove.setAttribute('aria-label', 'Delete chat');
  });
}

function attachment() {
  $('#attachment').hidden = !chat.file;
  $('#filename').textContent = chat.file?.name || '';
}
function resize() {
  input.style.height = 'auto';
  input.style.height = input.scrollHeight + 'px';
}
function select(item = { turns: [] }) {
  if (request) return notify('Stop the current reply first.');
  clearSearch();
  chat = item;
  dialog.close();
  document.body.classList.remove('open');
  input.value = '';
  resize();
  render();
  input.focus();
}
function format(parent, text) {
  parent.replaceChildren();
  text.split('```').forEach((section, index) => {
    if (index % 2) add(parent, 'pre', section.replace(/^[\w+#.-]*\n/, ''));
    else section.split('**').forEach((part, i) => add(parent, i % 2 ? 'strong' : 'span', part));
  });
}
function render() {
  const active = Boolean(chat.turns.length);
  stage.classList.toggle('active', active);
  $('#welcome').hidden = $('#ideas').hidden = active;
  const thread = $('#thread');
  thread.hidden = !active;
  thread.replaceChildren();
  attachment();
  menu($('#recent'), chats);
  for (const turn of chat.turns) {
    const article = add(thread, 'article');
    add(article, 'div', turn.question, 'question');
    const author = add(article, 'div', starterModel.name, 'author');
    const img = new Image(24, 24);
    img.src = '/mark.svg';
    img.alt = '';
    author.prepend(img);
    if (turn.model !== starterModel.name) add(author, 'small', turn.model);
    const reply = add(article, 'div', '', 'answer');
    if (request && turn === chat.turns.at(-1)) {
      reply.textContent = 'Thinking…';
      continue;
    }
    format(reply, turn.reply);
    if (turn.note) add(article, 'small', turn.note);
    if (turn.excerpts.length) {
      const details = add(article, 'details');
      add(details, 'summary', 'Source excerpts · ' + turn.excerpts.length);
      turn.excerpts.forEach((p, i) => {
        if (turn.sources) add(details, 'strong', turn.sources[i]);
        add(details, 'p', p);
      });
    }
    const actions = add(article, 'div', '', 'actions');
    if (turn.reply) button(actions, 'Copy', async () => {
      try { await navigator.clipboard.writeText(turn.reply); notify('Copied'); }
      catch { notify('Clipboard unavailable. Select the answer to copy it.'); }
    }, 'copy');
    if (turn === chat.turns.at(-1)) button(actions, 'Retry', () => generate(turn.question, true), 'retry');
  }
  stage.scrollTop = stage.scrollHeight;
}

$('#toggle').onclick = () => document.body.classList.toggle(matchMedia('(max-width:900px)').matches ? 'open' : 'collapsed');
$('#closeSide').onclick = $('#shade').onclick = () => document.body.classList.remove('open');
$('#newChat').onclick = () => select();
$('#search').onclick = () => {
  modal('Search chats');
  const field = add(content, 'input');
  field.placeholder = 'Search messages';
  const results = add(content, 'div');
  field.oninput = () => menu(results, chats.filter(c => c.turns.some(t =>
    (t.question + ' ' + t.reply).toLowerCase().includes(field.value.toLowerCase()))));
  field.oninput();
  field.focus();
};
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && ['j','k'].includes(e.key)) {
    e.preventDefault();
    $(e.key === 'k' ? '#search' : '#newChat').click();
  }
  if (e.key === 'Escape') document.body.classList.remove('open');
});

function theme(light) {
  document.body.classList.toggle('light', light);
  icon($('#theme'), light ? 'moon' : 'sun');
}
theme(localStorage.theme === 'light');
$('#theme').onclick = () => {
  localStorage.theme = document.body.classList.contains('light') ? 'dark' : 'light';
  theme(localStorage.theme === 'light');
};
function setDetail(value) {
  detailed = value;
  $('#length span').textContent = value ? 'Detailed' : 'Concise';
}
setDetail(detailed);
$('#length').onclick = () => { setDetail(!detailed); localStorage.detail = detailed; };
$('#settings').onclick = () => {
  modal('Settings');
  button(content, 'Model · ' + (model?.name || 'Offline'), () => $('#choose').click());
  button(content, 'Theme · ' + (document.body.classList.contains('light') ? 'Light' : 'Dark'), () => {
    $('#theme').click(); $('#settings').click();
  });
  button(content, 'Replies · ' + $('#length span').textContent, () => {
    $('#length').click(); $('#settings').click();
  });
  add(content, 'p', starterModel.name + ' · Local inference. The model can make mistakes. There is no live internet access.');
};
$('#backups').onclick = () => {
  modal('Chat backups');
  add(content, 'p', 'Move conversations between browsers. The JSON file contains your messages and attached text in plain text. Keep it private.');
  button(content, 'Export all chats', () => {
    const url = URL.createObjectURL(new Blob([serialize(chats)], { type: 'application/json' }));
    const link = add(content, 'a');
    link.href = url;
    link.download = 'psycho-backup.json';
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }).disabled = !chats.length || Boolean(request);
  button(content, 'Import chats from JSON', () => $('#restore').click()).disabled = Boolean(request);
};
$('#restore').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 16000000) throw Error();
    const imported = parseBackup(await file.text());
    const known = new Set(chats.map(c => JSON.stringify(c)));
    const fresh = imported.filter(c => !known.has(JSON.stringify(c)));
    const combined = [...fresh, ...chats];
    save(combined);
    chats = combined;
    select(fresh[0] || chat);
    notify('Imported ' + fresh.length + ' new chats.');
  } catch {
    add(content, 'p', 'Could not import. Check the backup format and available browser storage.');
  }
};

$('#attach').onclick = () => $('#file').click();
$('#file').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (file.size > 200000 || !/\.(txt|md|csv|json)$/i.test(file.name)) return notify('Choose a TXT, MD, CSV or JSON file up to 200 KB.');
  const target = chat;
  const text = await file.text();
  if (!text.trim() || text.includes('\0')) return notify('Choose a nonempty text file.');
  if (target !== chat || request) return;
  clearSearch();
  chat.file = { name: file.name, text };
  attachment();
  if (chat.turns.length) persist();
  input.focus();
};
$('#remove').onclick = () => {
  clearSearch();
  delete chat.file;
  attachment();
  if (chat.turns.length) persist();
};
const ideas = [
  'Write a Python function that removes duplicates from a list while preserving order.',
  'Suggest five unusual weekend projects I can build for free.',
  'Explain how a neural network learns, using a simple analogy.',
  'Make a seven-day plan to learn the basics of JavaScript.'
];
document.querySelectorAll('#ideas button').forEach((btn, i) => btn.onclick = () => {
  input.value = ideas[i]; resize(); input.focus(); input.select();
});

function choose(item) {
  model = item;
  $('#modelName').textContent = model.name;
}
$('#choose').onclick = () => {
  modal('Local models');
  models.forEach(item => button(content, (item === model ? '✓ ' : '') + item.name, () => {
    choose(item); localStorage.model = item.id; dialog.close();
  }));
  add(content, 'p', 'To add a model, place a trusted chat GGUF file in the models folder and restart Psycho.');
};
async function connect() {
  try {
    const response = await fetch('/models');
    models = await response.json();
    choose(models.find(m => m.id === localStorage.model) || models[0]);
    $('#status').textContent = 'Local';
    $('#status').classList.add('online');
  } catch {
    $('#status').textContent = 'Offline';
    $('#modelName').textContent = 'Disconnected';
    setTimeout(connect, 4000);
  }
}

let searchWorker;
function clearSearch() {
  searchWorker?.terminate();
  searchWorker = undefined;
}

async function searchFile(text, question, signal) {
  try {
    searchWorker ??= new Worker('/search-worker.js', { type: 'module' });
    const hits = await new Promise((resolve, reject) => {
      const stop = () => { clearSearch(); reject(signal.reason); };
      signal.addEventListener('abort', stop, { once: true });
      const finish = result => {
        signal.removeEventListener('abort', stop);
        searchWorker.onmessage = searchWorker.onerror = null;
        resolve(result);
      };
      searchWorker.onmessage = event => finish(event.data);
      searchWorker.onerror = () => finish(null);
      searchWorker.postMessage({ text, question });
    });
    if (hits) return hits;
  } catch {
    signal.throwIfAborted();
  }
  clearSearch();
  notify('Semantic search unavailable. Using keywords.');
  return indexDocument(text)(question);
}

async function generate(question, retry = false) {
  if (request) return;
  if (!model) return notify('Start the local server to chat.');
  if (!question) return input.focus();
  if (retry) chat.turns.pop();
  const history = chat.turns.filter(t => t.reply).slice(-8).map(t => [t.question, t.reply]);
  const excerpts = [];
  const selectedId = model.id;
  const useDetail = detailed;
  const turn = { question, model: model.name, reply: '', note: '', excerpts };
  chat.turns.push(turn);
  chats = [chat, ...chats.filter(c => c !== chat)];
  if (!retry) { input.value = ''; resize(); }
  const send = $('#send');
  request = new AbortController();
  $('#attach').disabled = $('#remove').disabled = true;
  icon(send, 'stop');
  send.setAttribute('aria-label', 'Stop reply');
  render();
  const output = $('article:last-child .answer');
  let complete = false;
  try {
    if (chat.file) {
      output.textContent = 'Searching ' + chat.file.name + '…';
      const hits = await searchFile(chat.file.text, question, request.signal);
      if (!hits.length) {
        turn.reply = 'I couldn’t find a relevant passage in this file. Try different wording or remove the attachment for a general answer.';
        return;
      }
      turn.sources = hits.map(({ first, last }) => chat.file.name +
        (first === last ? ' · Line ' + first : ' · Lines ' + first + '–' + last));
      excerpts.push(...hits.map(hit => hit.body));
      output.textContent = 'Reading ' + hits.length + (hits.length === 1 ? ' passage…' : ' passages…');
    }
    const response = await fetch('/chat', {
      method: 'POST', headers: { 'Content-Type':'application/json' },
      signal: request.signal, body: JSON.stringify({ id:selectedId, question, detailed:useDetail, history, excerpts })
    });
    if (!response.ok) throw Error(await response.text());
    let pending = '';
    for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
      const lines = (pending + chunk).split('\n');
      pending = lines.pop();
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.error) throw Error(event.error);
        if (event.done) complete = true;
        if (event.limited) turn.note = 'Reply limit reached. Ask me to continue.';
        if (event.text) turn.reply += event.text;
      }
      const follow = stage.scrollHeight - stage.scrollTop - stage.clientHeight < 90;
      output.textContent = turn.reply;
      if (follow) stage.scrollTop = stage.scrollHeight;
    }
    if (!complete || !turn.reply.trim()) throw Error('Incomplete reply. Try again.');
  } catch (error) {
    turn.note = request.signal.aborted ? 'Reply stopped.' : error.message.slice(0, 500);
  } finally {
    request = null;
    $('#attach').disabled = $('#remove').disabled = false;
    icon(send, 'arrow');
    send.setAttribute('aria-label', 'Send message');
    persist();
    render();
  }
}
input.oninput = resize;
input.onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!request) $('form').requestSubmit();
  }
};
$('form').onsubmit = e => {
  e.preventDefault();
  if (request) request.abort();
  else generate(input.value.trim());
};
render();
connect();
