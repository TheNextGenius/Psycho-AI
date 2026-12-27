import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const routes = new Map([
  ['/', ['index.html', 'text/html']],
  ['/calculator.js', ['calculator.js', 'text/javascript']],
  ['/wikipedia.js', ['wikipedia.js', 'text/javascript']],
  ['/voice.js', ['voice.js', 'text/javascript']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/data.js', ['data.js', 'text/javascript']],
  ['/search.js', ['search.js', 'text/javascript']],
  ['/search-worker.js', ['search-worker.js', 'text/javascript']],
  ['/tern_engine.js', ['../node_modules/@ternlight/base/pkg-web/tern_engine.js', 'text/javascript']],
  ['/tern_engine_bg.wasm', ['../node_modules/@ternlight/base/pkg-web/tern_engine_bg.wasm', 'application/wasm']],
  ['/mask.png', ['mask.png', 'image/png']],
  ['/marker.woff2', ['marker.woff2', 'font/woff2']],
  ['/style.css', ['style.css', 'text/css']],
  ['/mark.svg', ['mark.svg', 'image/svg+xml']]
]);

const validText = (x, n) => typeof x === 'string' && x.trim() && x.length <= n;

export function validRequest(data, models) {
  return models.some(m => m.id === data?.id) && validText(data.question, 6000) &&
    (data.memory === undefined || (typeof data.memory === 'string' && data.memory.length <= 600)) &&
    typeof data.detailed === 'boolean' && Array.isArray(data.history) && data.history.length <= 8 &&
    data.history.every(turn => Array.isArray(turn) && turn.length === 2 &&
      turn.every(s => validText(s, 12000))) &&
    Array.isArray(data.excerpts) && data.excerpts.length <= 3 &&
    data.excerpts.every(s => validText(s, 900));
}

export function localServer(engine) {
  let busy = false;
  return createServer(async (req, res) => {
    const { host, origin } = req.headers;
    const port = req.socket.localPort;
    res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' https://en.wikipedia.org/w/api.php; script-src 'self' " + (req.url === '/search-worker.js' ? "'wasm-unsafe-eval'" : '') + "; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    const fail = (code, message) => res.writeHead(code, {'Content-Type':'text/plain'}).end(message);
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(host) ||
        (origin && origin !== 'http://' + host)) return fail(403, 'Local requests only.');
    try {
      if (req.method === 'GET' && routes.has(req.url)) {
        const [file, type] = routes.get(req.url);
        const body = await readFile(new URL('./public/' + file, import.meta.url));
        res.writeHead(200, { 'Content-Type': type.startsWith('text/') ? type + '; charset=utf-8' : type }).end(body);
        return;
      }
      if (req.method === 'GET' && req.url === '/models') {
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(engine.models));
      }
      if (req.method !== 'POST' || req.url !== '/chat') return fail(404, 'Not found.');
      if (req.headers['content-type'] !== 'application/json') return fail(415, 'Expected JSON.');
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 512000) return fail(413, 'Conversation too large.');
        chunks.push(chunk);
      }
      let data;
      try { data = JSON.parse(Buffer.concat(chunks).toString()); }
      catch { return fail(400, 'Invalid JSON.'); }
      if (!validRequest(data, engine.models)) return fail(400, 'Invalid message or model.');
      if (busy) return fail(409, 'Another reply is in progress. Try again shortly.');
      busy = true;
      const controller = new AbortController();
      res.on('close', () => controller.abort());
      res.setHeader('Content-Type', 'application/x-ndjson');
      const send = event => res.write(JSON.stringify(event) + '\n');
      try {
        const reason = await engine.answer(data, controller.signal, text => send({ text }));
        send({ done: true, limited: reason === 'maxTokens' });
      } catch (error) {
        if (!controller.signal.aborted) {
          send({ error: error instanceof RangeError ? error.message : 'Generation failed. Check model compatibility and available memory.' });
        }
      } finally {
        busy = false;
        res.end();
      }
    } catch {
      if (!res.headersSent) fail(500, 'Local server error.');
      else res.end();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { createEngine } = await import('./engine.js');
  const engine = await createEngine();
  const server = localServer(engine);
  server.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => {
    console.log('Psycho is ready at http://127.0.0.1:' + server.address().port);
  });
}
