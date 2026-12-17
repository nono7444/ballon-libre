// ——— Ballon Libre : relais du coop en ligne (WebSocket /api/foot/ws, sans compte) ———
// L'hôte fait tourner le match sur son appareil ; le serveur ne garde rien et ne fait que transmettre, par salon de 2 à 4.
const FOOT_MAX_ROOMS = 30, FOOT_MAX_MSG = 24 * 1024, FOOT_MAX_CONN = 120;
const footRooms = new Map();
let footConns = 0;
function footFrame(data, op) {
  const b = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const h = b.length < 126 ? Buffer.from([0x80 | op, b.length]) : Buffer.from([0x80 | op, 126, b.length >> 8, b.length & 255]);
  return Buffer.concat([h, b]);
}
function footSocket(req, socket, head) {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || footConns >= FOOT_MAX_CONN) return socket.destroy();
  footConns++;
  const accept = crypto.createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  socket.setTimeout(0);
  const c = { room: null, id: 0, alive: true, count: 0 };
  let buf = Buffer.alloc(0), parts = [], partOp = 0, partLen = 0, closed = false;
  // Un appareil trop lent saute des images au lieu d'accumuler du retard
  c.send = (data, op = 1) => { if (!closed && (op !== 2 || socket.writableLength < 120_000)) socket.write(footFrame(data, op)); };
  c.json = (o) => c.send(JSON.stringify(o));
  const end = () => {
    if (closed) return;
    closed = true; footConns--; clearInterval(beat); clearTimeout(idle);
    const r = c.room;
    if (r) {
      if (r.host === c) { footRooms.delete(r.code); for (const p of r.peers.values()) { p.json({ t: 'fin' }); p.room = null; } }
      else if (r.peers.delete(c.id)) r.host.json({ t: 'bye', id: c.id });
      c.room = null;
    }
    socket.destroy();
  };
  const beat = setInterval(() => { if (!c.alive) return end(); c.alive = false; c.count = 0; socket.write(footFrame('', 9)); }, 20_000);
  const idle = setTimeout(() => { if (!c.room) end(); }, 15_000);
  const text = (s) => {
    const r = c.room;
    if (!r) {
      const m = JSON.parse(s);
      if (m.t === 'host') {
        if (footRooms.size >= FOOT_MAX_ROOMS) return c.json({ t: 'err', e: 'trop' });
        const abc = 'ABCDEFGHJKLMNPRSTUVWXZ'; let code;
        do code = Array.from({ length: 4 }, () => abc[crypto.randomInt(abc.length)]).join(''); while (footRooms.has(code));
        c.room = { code, host: c, peers: new Map(), next: 1 }; footRooms.set(code, c.room);
        return c.json({ t: 'room', code });
      }
      if (m.t === 'join') {
        const x = footRooms.get(String(m.code || '').toUpperCase());
        if (!x) return c.json({ t: 'err', e: 'code' });
        if (x.peers.size >= 3) return c.json({ t: 'err', e: 'plein' });
        c.room = x; c.id = x.next++; x.peers.set(c.id, c);
        return c.json({ t: 'joined', code: x.code, id: c.id });
      }
      return;
    }
    if (r.host === c) {
      const one = /^@(\d{1,6}) /.exec(s);
      if (one) return r.peers.get(Number(one[1]))?.send(s.slice(one[0].length));
      for (const p of r.peers.values()) p.send(s);
    } else { JSON.parse(s); r.host.send(`{"t":"m","id":${c.id},"d":${s}}`); }
  };
  socket.on('data', (d) => {
    buf = buf.length ? Buffer.concat([buf, d]) : d;
    try {
      while (buf.length >= 2) {
        const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80; let len = buf[1] & 127, o = 2;
        if (!masked || len === 127) return end();
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); o = 4; }
        if (len + partLen > FOOT_MAX_MSG) return end();
        if (buf.length < o + 4 + len) return;
        const mask = buf.subarray(o, o + 4), body = Buffer.from(buf.subarray(o + 4, o + 4 + len)); for (let i = 0; i < len; i++) body[i] ^= mask[i & 3];
        buf = buf.subarray(o + 4 + len); c.alive = true;
        if (op === 8) return end();
        if (op === 9) { socket.write(footFrame(body, 10)); continue; }
        if (op === 10) continue;
        if (++c.count > 4000) return end(); // 200 messages par seconde au plus
        if (op) partOp = op; parts.push(body); partLen += len;
        if (!fin) continue;
        const all = parts.length > 1 ? Buffer.concat(parts) : parts[0]; parts = []; partLen = 0;
        if (partOp === 1) text(all.toString('utf8'));
        else if (partOp === 2 && c.room?.host === c) for (const p of c.room.peers.values()) p.send(all, 2);
      }
    } catch { end(); }
  });
  socket.on('error', end); socket.on('close', end); socket.on('end', end);
  if (head?.length) socket.emit('data', head);
}
server.on('upgrade', (req, socket, head) => {
  if ((req.url || '').split('?')[0] === '/api/foot/ws') return footSocket(req, socket, head);
  socket.destroy();
});
