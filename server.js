// Serves the "site" folder at http://localhost:4180, to this computer only.
const http = require('http'), fs = require('fs'), path = require('path'), { exec } = require('child_process');
const root = path.join(__dirname, 'site'), port = 4180, address = 'http://localhost:' + port + '/';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain' };
const open = () => { if (!process.argv.includes('--no-open')) exec('start "" "' + address + '"'); };
http.createServer((req, res) => {
  let file;
  try { file = path.join(root, decodeURIComponent(new URL(req.url, address).pathname)); } catch { res.writeHead(400); return res.end(); }
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  if (file.endsWith(path.sep) || file === root) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' });
    res.end(data);
  });
}).on('error', e => { if (e.code === 'EADDRINUSE') { console.log('Noctis is already running.'); open(); } else throw e; })
  .listen(port, 'localhost', () => { console.log('Noctis is running at ' + address + '\nKeep this window open. Close it to stop Noctis.'); open(); });
