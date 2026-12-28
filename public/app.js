import { calculate, isArithmetic } from './calculator.js';
import { lookupWikipedia } from './wikipedia.js';
import { directAnswer, isEcho, modelHistory, modelMemory } from './voice.js';
import { indexFiles } from './search.js';
import { parseBackup, starterModel, serialize, saveChats, maxFiles, loadMemory, saveMemory, memoryLimit } from './data.js';

const inBrowser = document.documentElement.dataset.runtime === 'browser';
const $ = selector => document.querySelector(selector);
const icons = {
  memory:'M5 3h14v18l-7-5-7 5zM9 8h6m-6 4h4',
  external:'M6 18 18 6M7 6h11v11',
  calculator:'M5 2h14v20H5zM8 5h8v4H8zM8 13h.1M12 13h.1M16 13h.1M8 17h.1M12 17h.1M16 17h.1',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18',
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
let storageBlocked = false;
function save(items = chats) {
  if (storageBlocked) throw Error('Unreadable chat archive.');
  saveChats(localStorage, items);
}
function persist() {
  try { save(); }
  catch { notify('Chats not saved. Export a backup before leaving this page.'); }
}
try { if (localStorage.psycho) chats = parseBackup(localStorage.psycho); }
catch { storageBlocked = true; notify('Saved chats are unreadable. Original storage left untouched.'); }

function menu(parent, items) {
  parent.replaceChildren();
  if (!items.length) add(parent, 'p', parent === $('#recent') ? 'No chats yet' : 'No matching chats', 'empty');
  items.forEach(item => {
    const row = add(parent, 'div', '', item === chat ? 'row selected' : 'row');
    const title = item.turns[0].question;
    button(row, title, () => select(item)).title = title;
    const remove = button(row, '', () => {
      if (request) return notify('Stop the reply before deleting a chat.');
      if (!confirm('Delete this chat and its files from this browser?')) return;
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
  const box = $('#attachment');
  box.replaceChildren();
  box.hidden = !chat.files?.length;
  for (const file of chat.files || []) {
    const chip = add(box, 'div', '', 'file-chip');
    icon(chip, 'file');
    add(chip, 'span', file.name).title = file.name;
    const remove = button(chip, '', () => {
      clearSearch();
      chat.files = chat.files.filter(f => f !== file);
      attachment();
      if (chat.turns.length) persist();
    }, 'x');
    remove.type = 'button';
    remove.disabled = Boolean(request);
    if (file === chat.files[0]) remove.id = 'remove';
    remove.className = 'icon';
    remove.setAttribute('aria-label', 'Remove ' + file.name);
  }
}
function resize() {
  input.style.height = 'auto';
  input.style.height = input.scrollHeight + 'px';
}
function select(item = { turns: [] }) {
  if (request) return notify('Stop the current reply first.');
  clearSearch();
  chat = item;
  setTool(null);
  dialog.close();
  document.body.classList.remove('open');
  input.value = '';
  resize();
  render();
  input.focus();
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); notify('Copied'); }
  catch { notify('Clipboard unavailable. Select the answer to copy it.'); }
}

function format(parent, text) {
  parent.replaceChildren();
  text.split('```').forEach((section, index) => {
    if (index % 2) {
      const header = section.match(/^([\w+#.-]{0,32})\r?\n/);
      const code = section.slice(header?.[0].length ?? 0);
      const block = add(parent, 'div', '', 'code-block');
      const bar = add(block, 'div', '', 'code-bar');
      add(bar, 'span', header?.[1] || 'Code');
      button(bar, 'Copy code', () => copyText(code), 'copy');
      add(block, 'pre', code);
    } else {
      section.split('**').forEach((part, i) => add(parent, i % 2 ? 'strong' : 'span', part));
    }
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
    const author = add(article, 'div', '', 'author');
    add(author, 'span', 'Psycho', 'signature');
    const img = new Image(24, 24);
    img.src = './mark.svg';
    img.alt = '';
    author.prepend(img);
    if (turn.tool) add(author, 'small', turn.tool === 'wiki' ? 'Wikipedia' : 'The math', 'stamp');
    else if (turn.excerpts.length) add(author, 'small', 'File analysis', 'stamp');
    else if (turn.reply.includes('```')) add(author, 'small', 'Code', 'stamp');
    else if (turn.model !== starterModel.name) add(author, 'small', turn.model);
    const reply = add(article, 'div', '', 'answer');
    if (request && turn === chat.turns.at(-1)) {
      reply.textContent = 'Working the angles…';
      continue;
    }
    if (turn.tool === 'calculator' && turn.reply) {
      reply.classList.add('result');
      add(reply, 'span', '=', 'equals');
      add(reply, 'strong', turn.reply);
    } else format(reply, turn.reply);
    if (turn.note) add(article, 'small', turn.note);
    if (turn.pageIds?.length) {
      const links = add(article, 'div', '', 'references');
      turn.pageIds.forEach((id, i) => {
        const link = add(links, 'a', '[' + (i + 1) + '] ' + turn.sources[i]);
        icon(link, 'external');
        link.href = 'https://en.wikipedia.org/?curid=' + id;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      });
    }
    if (turn.excerpts.length) {
      const details = add(article, 'details');
      add(details, 'summary', 'Evidence · ' + turn.excerpts.length);
      details.ontoggle = () => {
        if (!details.open) return;
        const top = details.getBoundingClientRect().top;
        const bottom = $('#bottom').getBoundingClientRect().top;
        const hidden = details.getBoundingClientRect().bottom - bottom + 16;
        if (hidden > 0) stage.scrollTop += Math.min(hidden, Math.max(0, top - stage.getBoundingClientRect().top - 12));
      };
      if (turn.pageIds) {
        const credit = add(details, 'small', 'Wikipedia contributors · Shortened excerpts · ');
        const license = add(credit, 'a', 'CC BY-SA 4.0');
        license.href = 'https://creativecommons.org/licenses/by-sa/4.0/';
        license.target = '_blank';
        license.rel = 'noopener noreferrer';
      }
      turn.excerpts.forEach((p, i) => {
        if (turn.sources) add(details, 'strong', turn.sources[i]);
        add(details, 'p', p);
      });
    }
    const actions = add(article, 'div', '', 'actions');
    if (turn.reply) button(actions, 'Copy', () => copyText(turn.reply), 'copy');
    if (turn === chat.turns.at(-1)) button(actions, 'Retry', () => submitQuestion(turn.question, turn.tool, true), 'retry');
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
  add(content, 'p', 'Psycho · Local inference. The model can make mistakes. Wikipedia searches require confirmation each time.');
};
function readMemory() {
  return loadMemory(localStorage);
}
function writeMemory(value) {
  saveMemory(localStorage, value);
  memoryStatus();
}
function memoryStatus() {
  $('#memory').classList.toggle('saved', Boolean(readMemory()));
}
memoryStatus();
$('#memory').onclick = () => {
  modal('Memory');
  add(content, 'p', 'Edit notes here or say “Remember that…” in chat. Notes stay in this browser and guide ordinary chats. I leave them out of file and Wikipedia requests.');
  const notes = add(content, 'textarea');
  notes.id = 'notes';
  notes.maxLength = memoryLimit;
  notes.rows = 5;
  notes.value = readMemory();
  notes.placeholder = 'Call me Alex. I prefer Python and short explanations.';
  notes.setAttribute('aria-label', 'Memory notes');
  const count = add(content, 'small');
  notes.oninput = () => { count.textContent = notes.value.length + ' / ' + memoryLimit; };
  notes.oninput();
  const warning = add(content, 'p', 'Keep secrets out. Clearing memory won’t erase past answers. Notes are separate from chat backups.');
  const storeNotes = value => {
    try {
      writeMemory(value);
    } catch {
      warning.textContent = 'No space left. Your previous memory is unchanged.';
      return;
    }
    dialog.close();
    document.body.classList.remove('open');
    notify(value ? 'On record. I’ll keep it in mind.' : 'Memory cleared.');
  };
  button(content, 'Save memory', () => storeNotes(notes.value.trim()), 'memory');
  button(content, 'Clear memory', () => storeNotes(''), 'trash').disabled = !readMemory();
  notes.focus();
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
  const files = Array.from(e.target.files);
  e.target.value = '';
  if (!files.length) return;
  const target = chat;
  const existing = chat.files || [];
  if (existing.length + files.length > maxFiles) return notify('Three files at a time. Remove one to make room.');
  if (new Set([...existing, ...files].map(f => f.name)).size !== existing.length + files.length) {
    return notify('Two files have the same name. Rename one first.');
  }
  if (files.some(f => f.size > 200000 || !/\.(txt|md|csv|json)$/i.test(f.name))) {
    return notify('Choose TXT, MD, CSV or JSON files up to 200 KB each.');
  }
  const batch = [];
  try {
    for (const file of files) {
      const text = await file.text();
      if (!text.trim() || text.includes('\0')) return notify('Choose nonempty text files.');
      batch.push({ name:file.name, text });
    }
  } catch { return notify('Couldn’t read that file. Try again.'); }
  if (target !== chat || request || (chat.files && chat.files !== existing)) return;
  clearSearch();
  setTool(null);
  chat.files = [...existing, ...batch];
  attachment();
  if (chat.turns.length) persist();
  input.focus();
};
const ideas = [
  'Write a Python function that removes duplicates from a list while preserving order.',
  'Suggest five unusual weekend projects I can build for free.',
  'Explain how a neural network learns, using a simple analogy.',
  'Make a seven-day plan to learn the basics of JavaScript.'
];
document.querySelectorAll('#ideas button').forEach((btn, i) => btn.onclick = () => {
  setTool(null);
  input.value = ideas[i]; resize(); input.focus(); input.select();
});

function choose(item) {
  model = item;
  $('#modelName').textContent = model.name;
  if (inBrowser) updatePrivacy();
}
$('#choose').onclick = async () => {
  if (request) return notify('Stop the reply before switching models.');
  if (inBrowser) {
    const { full } = await import('./model-info.js');
    modal('On-device models');
    button(content, (model === starterModel ? '✓ ' : '') + starterModel.name, () => {
      choose(starterModel);
      dialog.close();
    });
    add(content, 'p', 'The first AI reply loads 397 MB. Use Wi-Fi and keep this tab open. Your browser can reuse the saved files.');
    add(content, 'h3', full.name);
    add(content, 'p', 'For devices with extra memory. Save the 1.2 GB file to Files, then select it here. It stays on your device for this session.');
    const link = add(content, 'a', 'Download Full (1.2 GB)');
    link.href = full.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const picker = add(content, 'input');
    picker.type = 'file';
    picker.hidden = true;
    picker.onchange = () => {
      const file = picker.files[0];
      if (!file) return;
      if (file.size !== full.bytes) return notify('Select the original Psycho 1.1 Full GGUF.');
      choose({ id: full.id, name: full.name, file });
      dialog.close();
    };
    button(content, 'Choose Full from Files', () => picker.click(), 'file').className = 'file-model';
    return;
  }
  modal('Local models');
  models.forEach(item => button(content, (item === model ? '✓ ' : '') + item.name, () => {
    choose(item); localStorage.model = item.id; dialog.close();
  }));
  if (models.some(m => m.id === 'psycho-1.1-bf16.gguf')) {
    add(content, 'p', 'Full runs the complete 16-bit model. Psycho 1.1 uses less memory. Base turns off the identity training.');
  } else {
    add(content, 'p', 'Psycho 1.1 uses our local fine-tune. Base turns off the identity training.');
    add(content, 'p', 'Run npm run model:full in the project folder to install the standalone 16-bit model (1.2 GB). Restart Psycho to use it.');
  }
  if (!models.some(m => m.id === 'psycho-1.1-large.gguf')) {
    add(content, 'p', 'Want more headroom? Run npm run model:large in the project folder for the optional 1.7B model (1.11 GB). Restart Psycho after installation.');
  }
  add(content, 'p', 'To add a model, place a trusted chat GGUF file in the models folder and restart Psycho.');
};
async function connect() {
  if (inBrowser) {
    choose(starterModel);
    $('#status').textContent = 'On device';
    $('#status').classList.add('online');
    return;
  }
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

async function searchFiles(files, question, signal) {
  try {
    searchWorker ??= new Worker('./search-worker.js', { type: 'module' });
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
      searchWorker.postMessage({ files, question });
    });
    if (hits) return hits;
  } catch {
    signal.throwIfAborted();
  }
  clearSearch();
  notify('Semantic search unavailable. Using keywords.');
  return indexFiles(files)(question);
}

let tool = null;
const normalPlaceholder = input.placeholder;
function setTool(next) {
  tool = next;
  for (const key of ['calculator', 'wiki']) {
    $('#' + key).setAttribute('aria-pressed', String(tool === key));
  }
  input.placeholder = tool === 'calculator' ? 'Try (120 + 30) × 2 or 18% of 250'
    : tool === 'wiki' ? 'Search Wikipedia for a topic…' : normalPlaceholder;
  updatePrivacy();
}
let mobileLoaded = false;
function updatePrivacy() {
  $('#privacy').textContent = tool === 'wiki' ? 'Confirm before sending a search to Wikipedia'
    : inBrowser && model === starterModel && !mobileLoaded ? 'First AI reply loads 397 MB · Chats stay here'
    : 'Chats stay on this device';
}
for (const key of ['calculator', 'wiki']) {
  $('#' + key).onclick = () => {
    if (chat.files?.length) return notify('Remove attached files before switching tools.');
    setTool(tool === key ? null : key);
    input.focus();
  };
}

function submitQuestion(question, selected, retry = false) {
  if (!question || request) return input.focus();
  if (!selected && !chat.files?.length && isArithmetic(question)) selected = 'calculator';
  if (selected !== 'wiki') return generate(question, selected, retry);
  if (question.length > 300) return notify('Shorten the Wikipedia query to 300 characters.');
  modal('Search Wikipedia?');
  add(content, 'p', 'Your browser will send this query to English Wikipedia. Your chat history and files stay here.');
  add(content, 'pre', question);
  button(content, 'Search once', () => {
    dialog.close();
    generate(question, 'wiki', retry);
  }, 'globe');
  button(content, 'Cancel', () => dialog.close()).focus();
}

async function streamModel(data, signal, progress, emit) {
  if (inBrowser) {
    const { answer } = await import('./browser.js');
    const finish = await answer(model, data, signal, progress, emit);
    if (model === starterModel) mobileLoaded = true;
    updatePrivacy();
    return finish === 'maxTokens';
  }
  const response = await fetch('/chat', {
    method: 'POST', headers: { 'Content-Type':'application/json' },
    signal, body: JSON.stringify({ id: model.id, ...data })
  });
  if (!response.ok) throw Error(await response.text());
  let pending = '', limited;
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    const lines = (pending + chunk).split('\n');
    pending = lines.pop();
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.error) throw Error(event.error);
      if (event.done) limited = Boolean(event.limited);
      if (event.text) emit(event.text);
    }
  }
  if (limited === undefined) throw Error('Incomplete reply. Try again.');
  return limited;
}

async function generate(question, selected, retry) {
  if (request) return;
  if (!model && selected !== 'calculator') return notify('Start the local server to chat.');
  if (!question) return input.focus();
  if (retry) chat.turns.pop();
  const recent = chat.turns.slice(-8).filter(t => t.reply.trim() && !t.tool && !t.excerpts.length);
  const history = recent.map(t => [t.question, t.reply]);
  const excerpts = [];
  const useDetail = detailed;
  const turn = { question, model: model?.name || starterModel.name, reply: '', note: '', excerpts };
  if (selected) turn.tool = selected;
  chat.turns.push(turn);
  chats = [chat, ...chats.filter(c => c !== chat)];
  if (!retry) { input.value = ''; setTool(null); resize(); }
  const send = $('#send');
  request = new AbortController();
  $('#attach').disabled = true;
  icon(send, 'stop');
  send.setAttribute('aria-label', 'Stop reply');
  render();
  const output = $('article:last-child .answer');
  try {
    const memory = !selected && !chat.files?.length ? readMemory() : '';
    if (!selected && !chat.files?.length) {
      turn.reply = directAnswer(question, turn.model, memory, { history, save: writeMemory });
      if (turn.reply) {
        turn.local = true;
        return;
      }
    }
    if (selected === 'calculator') {
      turn.reply = calculate(question);
      return;
    }
    if (selected === 'wiki') {
      output.textContent = 'Tracing sources on Wikipedia…';
      const pages = await lookupWikipedia(question, request.signal);
      if (!pages.length) {
        turn.reply = 'That trail went cold. Try a more specific Wikipedia topic.';
        return;
      }
      turn.sources = pages.map(p => p.title);
      turn.pageIds = pages.map(p => p.id);
      excerpts.push(...pages.map(p => p.text));
      output.textContent = 'Reading Wikipedia excerpts…';
    } else if (chat.files?.length) {
      output.textContent = chat.files.length === 1 ? 'Scanning ' + chat.files[0].name + '…' : 'Cross-checking ' + chat.files.length + ' files…';
      const hits = await searchFiles(chat.files, question, request.signal);
      if (!hits.length) {
        turn.reply = 'I couldn’t find a match in the evidence. Give me a different phrase or remove the files for a general answer.';
        return;
      }
      turn.sources = hits.map(({ name, first, last }) => name +
        (first === last ? ' · Line ' + first : ' · Lines ' + first + '–' + last));
      excerpts.push(...hits.map(hit => hit.body));
      output.textContent = 'Reading ' + hits.length + (hits.length === 1 ? ' passage…' : ' passages…');
    }
    const prompt = selected === 'wiki'
      ? 'Briefly explain this topic based on the article summaries: ' + question : question;
    let evidence = selected === 'wiki'
      ? excerpts.map((text, i) => '[' + (i + 1) + '] ' + turn.sources[i].slice(0, 85) + '\n' + text)
      : excerpts;
    if (!selected && chat.files?.length > 1) {
      evidence = excerpts.map((body, i) => '[' + turn.sources[i] + '] ' + body);
    }
    const context = evidence.length ? [] : modelHistory(history.filter((_, i) => !recent[i].local));
    const notes = evidence.length ? '' : modelMemory(question, memory, history);
    const run = async (prior, detail) => {
      turn.reply = turn.note = '';
      const limited = await streamModel({
        question: prompt, history: prior, detailed: detail, excerpts: evidence, memory: notes
      }, request.signal, status => { output.textContent = status; }, text => {
        const follow = stage.scrollHeight - stage.scrollTop - stage.clientHeight < 90;
        turn.reply += text;
        output.textContent = turn.reply;
        if (follow) stage.scrollTop = stage.scrollHeight;
      });
      if (!turn.reply.trim()) throw Error('Incomplete reply. Try again.');
      turn.note = limited ? 'I hit the reply limit. Say “continue” for the rest.' : '';
    };
    await run(context, useDetail);
    if (isEcho(question, turn.reply, context)) {
      request.signal.throwIfAborted();
      output.textContent = 'Checking that answer…';
      await run([], false);
      if (isEcho(question, turn.reply, context)) {
        turn.local = true;
        turn.reply = 'I’m repeating myself. Can you rephrase the question?';
        turn.note = '';
      }
    }
  } catch (error) {
    turn.note = request.signal.aborted ? 'Reply stopped.' : error.message.slice(0, 500);
  } finally {
    request = null;
    $('#attach').disabled = false;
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
  else submitQuestion(input.value.trim(), tool);
};
render();
connect();
