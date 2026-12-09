const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const PUB = path.join(__dirname, 'public'), PORT = process.env.PORT || 3000;
const BUILDER_CODE = process.env.BUILDER_CODE || '';
const ADMIN_CODE = process.env.ADMIN_CODE || '';
const SKIN_CODE = process.env.SKIN_CODE || '';
const SKIN_CODE2 = process.env.SKIN_CODE2 || '';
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
const SKINS1 = ['skin1', 'skin2'];   // liberadas por SKIN_CODE (e pelo admin)
const SKINS2 = ['skin3'];            // liberada SOMENTE por SKIN_CODE2 (1x1x1x1 Egg)
const BC = [...COLORS, '#dddddd', '#555555'];
const all = o => { const s = JSON.stringify(o); wss.clients.forEach(c => c.readyState === 1 && c.send(s)); };

// ===== Dia e noite: 22 minutos por ciclo completo, igual para todos =====
const CYCLE = 22 * 60 * 1000;
// fase 0 = nascer do sol, 0.25 = meio-dia, 0.5 = pôr do sol, 0.75 = meia-noite
let tPh = (Date.now() % CYCLE) / CYCLE, tRef = Date.now(), tFrozen = false;
const phase = () => tFrozen ? tPh : (tPh + (Date.now() - tRef) / CYCLE) % 1;

wss.on('connection', ws => {
  const id = nextId++;
  const p = { id, name: 'Jogador' + id, color: COLORS[4], x: 0, y: 0, z: 0, ry: 0, lastChat: 0, lastBuild: 0, lastName: 0, builder: false, unlocked: false, admin: false, owned: new Set(), joined: false, tries: 0 };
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
      if (COLORS.includes(m.c) || p.owned.has(m.c)) p.color = m.c;
    } else if (m.t === 'name') {
      const now = Date.now(), n = clean(m.name, 14);
      if (!n || now - p.lastName < 1000) return;
      p.lastName = now; p.name = n;
    } else if (m.t === 'move') {
      p.x = num(m.x, p.x); p.z = num(m.z, p.z); p.ry = num(m.ry, p.ry);
      p.y = Number.isFinite(+m.y) ? Math.max(0, Math.min(p.builder ? 80 : 30, +m.y)) : p.y;
    } else if (m.t === 'chat') {
      const now = Date.now(), text = clean(m.text, 120);
      if (!text || now - p.lastChat < 700) return;
      p.lastChat = now;
      all({ t: 'chat', id, name: p.name, text, admin: p.admin });
    } else if (m.t === 'code') {
      if (++p.tries > 8) return;
      const c = String(m.code).trim(), eq = k => k !== '' && c === k;
      const a = eq(ADMIN_CODE), b = eq(BUILDER_CODE), s = eq(SKIN_CODE), s2 = eq(SKIN_CODE2);
      if (a) { p.admin = true; p.unlocked = true; p.builder = true; SKINS1.forEach(k => p.owned.add(k)); }
      else if (b) { p.unlocked = true; p.builder = true; }
      if (s) SKINS1.forEach(k => p.owned.add(k));
      if (s2) SKINS2.forEach(k => p.owned.add(k));
      if (a || b || s || s2) p.tries = 0;
      if (a || b) ws.send(JSON.stringify({ t: 'builder', ok: true, admin: a }));
      if (a || s || s2) ws.send(JSON.stringify({ t: 'skins', ok: true, list: [...p.owned] }));
      if (!(a || b || s || s2)) ws.send(JSON.stringify({ t: 'builder', ok: false }));
    } else if (m.t === 'bmode') {
      p.builder = p.unlocked && !!m.on;
    } else if (m.t === 'time' && p.builder) {
      const now = Date.now();
      if (m.a === 'day') { tPh = 0.25; tRef = now; }
      else if (m.a === 'night') { tPh = 0.75; tRef = now; }
      else if (m.a === 'freeze') { if (tFrozen) { tFrozen = false; tRef = now; } else { tPh = phase(); tFrozen = true; } }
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
  const list = [...players.values()].filter(p => p.joined).map(({ id, name, color, x, y, z, ry, admin }) => ({ id, name, color, x, y, z, ry, admin }));
  all({ t: 'state', players: list, ph: +phase().toFixed(5), fz: tFrozen });
}, 100);

server.listen(PORT, () => console.log('Cidade Infinita rodando na porta ' + PORT));