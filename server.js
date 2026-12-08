const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const PUB = path.join(__dirname, 'public'), PORT = process.env.PORT || 3000;
const BUILDER_CODE = process.env.BUILDER_CODE || '';
const ADMIN_CODE = process.env.ADMIN_CODE || '';
const SKIN_CODE = process.env.SKIN_CODE || '';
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
const blocks = new Map(); const MAXB = 3000;
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);
const num = (v, d) => (Number.isFinite(+v) ? Math.max(-200, Math.min(200, +v)) : d);
const gi = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v) || 0)));
const COLORS = ['#ff5a5f', '#ffb347', '#f4e04d', '#5ad17a', '#4f8cff', '#b57bff'];
const SKINS = ['skin1', 'skin2'];
const BC = [...COLORS, '#dddddd', '#555555'];
const all = o => { const s = JSON.stringify(o); wss.clients.forEach(c => c.readyState === 1 && c.send(s)); };

wss.on('connection', ws => {
  const id = nextId++;
  const p = { id, name: 'Jogador' + id, color: COLORS[4], x: 0, z: 0, ry: 0, lastChat: 0, lastBuild: 0, builder: false, unlocked: false, admin: false, skins: false, joined: false, tries: 0 };
  players.set(id, p);
  ws.send(JSON.stringify({ t: 'init', id }));
  ws.send(JSON.stringify({ t: 'blocks', list: [...blocks.values()] }));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join') {
      p.name = clean(m.name, 14) || p.name;
      p.color = COLORS.includes(m.color) ? m.color : p.color;
      p.joined = true;
    } else if (m.t === 'color') {
      if (COLORS.includes(m.c) || (p.skins && SKINS.includes(m.c))) p.color = m.c;
    } else if (m.t === 'move') {
      p.x = num(m.x, p.x); p.z = num(m.z, p.z); p.ry = num(m.ry, p.ry);
    } else if (m.t === 'chat') {
      const now = Date.now(), text = clean(m.text, 120);
      if (!text || now - p.lastChat < 700) return;
      p.lastChat = now;
      all({ t: 'chat', id, name: p.name, text, admin: p.admin });
    } else if (m.t === 'code') {
      if (++p.tries > 8) return;
      const c = String(m.code).trim();
      const a = ADMIN_CODE !== '' && c === ADMIN_CODE;
      const b = BUILDER_CODE !== '' && c === BUILDER_CODE;
      const s = SKIN_CODE !== '' && c === SKIN_CODE;
      if (a) { p.admin = true; p.unlocked = true; p.builder = true; p.skins = true; }
      else if (b) { p.unlocked = true; p.builder = true; }
      if (s) p.skins = true;
      if (a || b || s) p.tries = 0;
      if (a || b) ws.send(JSON.stringify({ t: 'builder', ok: true, admin: a }));
      if (a || s) ws.send(JSON.stringify({ t: 'skins', ok: true }));
      if (!(a || b || s)) ws.send(JSON.stringify({ t: 'builder', ok: false }));
    } else if (m.t === 'bmode') {
      p.builder = p.unlocked && !!m.on;
    } else if ((m.t === 'place' || m.t === 'remove') && p.builder) {
      const now = Date.now(); if (now - p.lastBuild < 80) return; p.lastBuild = now;
      const x = gi(m.x, -99, 99), y = gi(m.y, 0, 9), z = gi(m.z, -99, 99), k = x + ',' + y + ',' + z;
      if (m.t === 'place') {
        if (blocks.size >= MAXB || blocks.has(k) || !BC.includes(m.c)) return;
        const b = { x, y, z, c: m.c }; blocks.set(k, b); all({ t: 'add', b });
      } else if (blocks.delete(k)) all({ t: 'del', b: { x, y, z } });
    }
  });
  ws.on('close', () => players.delete(id));
});

setInterval(() => {
  const list = [...players.values()].filter(p => p.joined).map(({ id, name, color, x, z, ry, admin }) => ({ id, name, color, x, z, ry, admin }));
  all({ t: 'state', players: list });
}, 100);

server.listen(PORT, () => console.log('Cidade Infinita rodando na porta ' + PORT));