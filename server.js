const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const PUB = path.join(__dirname, 'public'), PORT = process.env.PORT || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  let f = req.url.split('?')[0]; if (f === '/') f = '/index.html';
  const p = path.normalize(path.join(PUB, f));
  if (!p.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(d);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 2048 });
const players = new Map(); let nextId = 1;
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);
const num = (v, d) => (Number.isFinite(+v) ? Math.max(-200, Math.min(200, +v)) : d);
const COLORS = ['#ff5a5f', '#ffb347', '#f4e04d', '#5ad17a', '#4f8cff', '#b57bff'];

wss.on('connection', ws => {
  const id = nextId++;
  const p = { id, name: 'Jogador' + id, color: COLORS[4], x: 0, z: 0, ry: 0, lastChat: 0 };
  players.set(id, p);
  ws.send(JSON.stringify({ t: 'init', id }));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join') {
      p.name = clean(m.name, 14) || p.name;
      p.color = COLORS.includes(m.color) ? m.color : p.color;
    } else if (m.t === 'move') {
      p.x = num(m.x, p.x); p.z = num(m.z, p.z); p.ry = num(m.ry, p.ry);
    } else if (m.t === 'chat') {
      const now = Date.now(), text = clean(m.text, 120);
      if (!text || now - p.lastChat < 700) return;
      p.lastChat = now;
      const out = JSON.stringify({ t: 'chat', id, name: p.name, text });
      wss.clients.forEach(c => c.readyState === 1 && c.send(out));
    }
  });
  ws.on('close', () => players.delete(id));
});

setInterval(() => {
  const list = [...players.values()].map(({ id, name, color, x, z, ry }) => ({ id, name, color, x, z, ry }));
  const out = JSON.stringify({ t: 'state', players: list });
  wss.clients.forEach(c => c.readyState === 1 && c.send(out));
}, 100);

server.listen(PORT, () => console.log('Cidade Infinita rodando na porta ' + PORT));
