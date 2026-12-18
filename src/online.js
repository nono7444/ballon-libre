// Coop en ligne : l'hote fait tourner le match, le serveur Lumio relaie, les autres affichent et envoient leurs commandes.
import { HEADS, CUTS, ACCS, BUILDS, SKINS, HAIRS } from './body.js';
const URLS = ['wss://lumio.wawanono.lol/api/foot/ws'], RATE = 60, KINDS = ['soleil', 'nuages', 'pluie', 'neige'], STATES = ['kickoff', 'play', 'goal', 'reset', 'out', 'foul', 'set', 'end'], SETS = ['', 'throw', 'corner', 'free', 'pen', 'goalkick'], ACTS = { shoot: 3, pass: 1, cross: 0, jump: 0, tackle: 0, tackleDown: 0, tackleUp: 0 };
const num = (v, a, b, d = 0) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d, hex = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c : d, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// tout ce qui arrive d'un autre appareil est verifie avant usage
export const clean = q => { q = q || {}; const l = q.look || {}; return { name: String(q.name || 'Joueur').replace(/[^\p{L}\p{N} '\-]/gu, '').slice(0, 14) || 'Joueur', num: num(q.num, 0, 99, 7) | 0, look: { head: Object.hasOwn(HEADS, l.head) ? l.head : 'humain', skin: hex(l.skin, SKINS[1]), hairCol: hex(l.hairCol, HAIRS[1]), cut: num(l.cut, 0, CUTS.length - 1, 2) | 0, acc: num(l.acc, 0, ACCS.length - 1, 0) | 0, build: num(l.build, 0, BUILDS.length - 1, 0) | 0, ...(l.boot ? { boot: hex(l.boot, '#f7f7f7') } : {}) } }; };
export class Net {
  constructor(h) { this.h = h; this.reset(); }
  reset() { this.ws = null; this.on = this.host = this.cli = this.playing = false; this.code = ''; this.id = 0; this.list = []; this.buf = []; this.evq = []; this.ops = []; this.acc = 0; this.cur = 0; this.seq = 0; this.inT = 0; this.evs = []; }
  // ---------- connexion ----------
  open(first) {
    this.leave(); this.err = ''; this.wait = true; this.draw(); let i = 0; const go = () => { let ws; try { ws = new WebSocket(URLS[i]); } catch { return this.fail('Connexion impossible depuis cette page. Le jeu en ligne marche dans l\'appli.'); } ws.binaryType = 'arraybuffer'; this.ws = ws; let ok = false; const tm = setTimeout(() => { if (!ok) ws.close(); }, 8000);
      ws.onopen = () => { ok = true; clearTimeout(tm); ws.send(JSON.stringify(first)); }; ws.onmessage = e => { try { typeof e.data === 'string' ? this.text(e.data) : this.bin(e.data); } catch (x) { console.warn('reseau', x); } };
      ws.onclose = () => { if (this.ws !== ws) return; const was = this.playing; this.reset(); if (was) this.h.stop(); this.fail(ok ? this.err || 'La connexion a été coupée.' : 'Serveur Lumio injoignable. Vérifie ta connexion.'); }; }; go();
  }
  fail(m) { this.wait = false; this.err = m; this.draw(); }
  leave() { const w = this.ws; this.reset(); if (w) { w.onclose = null; try { w.close(); } catch { } } }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  create() { this.open({ t: 'host' }); } join(c) { this.open({ t: 'join', code: c }); }
  text(s) {
    const m = JSON.parse(s);
    if (m.t === 'room') { this.wait = false; this.on = this.host = true; this.code = m.code; this.list = [{ id: 0, ...clean(this.h.me()) }]; return this.draw(); }
    if (m.t === 'joined') { this.on = this.cli = true; this.code = m.code; this.id = m.id; return this.send({ t: 'hello', p: this.h.me() }); }
    if (m.t === 'err') { this.err = { code: 'Aucune partie avec ce code.', plein: 'Cette partie est déjà pleine.', trop: 'Trop de parties en cours, réessaie plus tard.' }[m.e] || 'Erreur du serveur.'; this.ws.close(); return; }
    if (m.t === 'fin') { this.err = 'L\'hôte a quitté la partie.'; this.ws.close(); return; }
    if (this.host) {
      if (m.t === 'bye') { const q = this.list.find(x => x.id === m.id); this.list = this.list.filter(x => x.id !== m.id); if (q && this.playing) { const p = this.h.sim().players[q.slot]; if (p) { p.human = false; p.inp = { x: 0, z: 0, sprint: false }; } this.h.toast(`${q.name} est parti, l'ordinateur prend sa place`); } return this.share(); }
      if (m.t === 'm') return this.fromPeer(m.id, m.d);
      return;
    }
    if (m.t === 'list') { this.wait = false; this.list = m.l.slice(0, 4).map(x => ({ id: num(x.id, 0, 99), ...clean(x) })); if (!this.playing) this.draw(); }
    else if (m.t === 'start') { const me = m.l.findIndex(x => x.id === this.id); if (me < 0) return; this.list = m.l.filter(x => x.id >= 0).slice(0, 4).map(x => ({ id: x.id, ...clean(x) })); this.buf = []; this.evq = []; this.cur = 0; this.slot = me; this.oldT = 0; this.raz(); this.playing = true; this.h.start(this.setup(m, me)); }
    else if (m.t === 'ev') this.evq.push(m); else if (m.t === 'clods') { const s = this.h.sim(); s.clods = m.l.slice(0, 80).map(c => ({ x: num(c[0], -40, 40), z: num(c[1], -40, 40), r: num(c[2], 0, .4, .1), h: num(c[3], 0, .2, .05), a: num(c[4], 0, 7) })); s.clodV++; }
    else if (m.t === 'lobby') { if (this.playing) { this.playing = false; this.h.stop(); } this.draw(); } else if (m.t === 'pause') this.h.toast(m.v ? 'L\'hôte a mis la partie en pause' : 'On reprend !');
  }
  fromPeer(id, d) {
    const q = this.list.find(x => x.id === id); if (!d || typeof d !== 'object') return;
    if (d.t === 'hello' && !q) { const n = { id, ...clean(d.p) }; if (this.playing) { const S = this.h.sim(), used = this.list.map(x => x.slot), sl = S.players.findIndex((p, i) => i < 4 && !used.includes(i)); if (sl < 0) return; n.slot = sl; S.players[sl].human = true; this.list.push(n); this.list.sort((a, b) => a.slot - b.slot); this.h.toast(`${n.name} rejoint la partie`); this.share(); this.ws.send('@' + id + ' ' + JSON.stringify({ ...this.last, l: this.roster(id) })); } else { this.list.push(n); this.share(); } return; }
    if (!q || !this.playing) return; const S = this.h.sim(), p = S.players[q.slot]; if (!p) return;
    if (d.i) { q.ck = num(d.k, 0, 65535) | 0; const x = num(d.i[0], -1, 1), z = num(d.i[1], -1, 1); p.inp = { x, z, sprint: !!d.i[2] }; } else if (Object.hasOwn(ACTS, d.a)) { const n = ACTS[d.a], a = (d.v || []).slice(0, n); if (d.a === 'shoot') S.shoot(num(a[0], .05, 1, .5), num(a[1], -1, 1), num(a[2], 0, 1), p); else if (d.a === 'pass') S.pass(!!a[0], p); else S[d.a](p); }
  }
  roster() { const l = []; for (const q of this.list) l[q.slot] = q; return Array.from({ length: this.size }, (_, i) => l[i] || { id: -1, name: 'Joueur', num: 9, look: null }); }
  share() { this.send({ t: 'list', l: this.list }); if (!this.playing) this.draw(); }
  // ---------- match ----------
  launch() { this.list.forEach((q, i) => q.slot = i); this.size = 5; const seed = Math.random() * 1e6 | 0, sky = KINDS[[0, 0, 0, 2, 3][Math.random() * 5 | 0]]; this.last = { t: 'start', seed, sky, n: this.list.length, size: this.size, venue: this.h.venue() }; this.send({ ...this.last, l: this.roster() }); this.playing = true; this.evs = []; this.ops = []; this.seq = 0; this.cv = -1; this.h.start(this.setup({ ...this.last, l: this.roster() }, 0)); }
  setup(m, me) { return { me, n: num(m.n, 1, 4, 2), size: num(m.size, 3, 5, 5), seed: num(m.seed, 0, 1e6) | 0, sky: KINDS.includes(m.sky) ? m.sky : 'soleil', venue: ['grand', 'jour', 'mer'].includes(m.venue) ? m.venue : 'grand', who: m.l.slice(0, 5).map(x => x && x.id >= 0 ? clean(x) : null) }; }
  act(k, ...a) { const s = this.h.sim(); if (this.cli && this.playing) this.send({ a: k, v: a }); else s[k](...a); }
  backToLobby() { this.playing = false; if (this.host) this.send({ t: 'lobby' }); this.h.stop(); this.draw(); }
  grab(ev) { for (const e of ev) { if (['tap', 'ctl', 'bounce', 'splash', 'grass'].includes(e.t) && Math.random() < .5 || e.t === 'dirt' && Math.random() < .6) continue; const o = {}, A = this.h.sim().all; for (const k in e) { const v = e[k]; o[k] = v && typeof v === 'object' ? { $: A.indexOf(v) } : typeof v === 'number' ? Math.round(v * 100) / 100 : v; } this.evs.push(o); } }
  hostTick(dt) {
    this.acc += dt; if (this.acc < 1 / RATE) return; this.acc %= 1 / RATE; if (this.ws.bufferedAmount > 9000) return; const S = this.h.sim(), A = S.all, ops = this.ops.splice(0, 60), b = S.ball, B = new ArrayBuffer(108 + A.length * 106 + ops.length * 6), D = new DataView(B); let o = 0; const u8 = v => { D.setUint8(o, Math.max(0, Math.min(255, v | 0))); o++; }, i16 = v => { D.setInt16(o, Math.max(-32767, Math.min(32767, Math.round(v)))); o += 2; }, f = v => { D.setFloat32(o, v); o += 4; }, ix = p => p ? Math.max(0, A.indexOf(p)) : 255;
    u8(2); u8(A.length); for (let i = 0; i < 4; i++) { const q = this.list.find(x => x.slot === i); D.setUint16(o, q && q.ck || 0); o += 2; } D.setUint32(o, ++this.seq); o += 4; f(S.clock); f(S.time); u8(STATES.indexOf(S.state)); u8(S.cheer + 1); u8(S.score[0]); u8(S.score[1]); u8(ix(S.owner)); u8(ix(b.holder)); u8(SETS.indexOf(S.set?.type || '')); u8(ix(S.taker)); f(S.set?.face || 0); for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) f(b[k]); for (const k of ['wx', 'wy', 'wz']) i16(b[k] * 50); const w = S.wx; u8(KINDS.indexOf(w.kind)); for (const k of ['cloud', 'rain', 'wind', 'wet', 'snowing', 'snow']) u8(w[k] * 255); f(w.a);
    for (const p of A) { i16(p.h % 6.2832 * 1000); u8((p.stun > .05) | (p.fly > .55) << 1 | (p.callT > 0) << 2 | (p.card > 0) << 3 | (p.burnt > 0) << 4 | p.human << 5 | (p.leap > 0) << 6 | !!p.hu << 7); u8(p.cc || 0); u8((p.dirt || 0) * 255); u8((p.torn || 0) * 255); u8(p.shoe || 0); u8((p.stam ?? 1) * 255); u8(p.pull ? ix(p.pull.q) : 255); u8(p.pull ? p.pull.k : 0); u8(p.pull ? p.pull.t * 60 : 0); for (let i = 0; i < 45; i++) i16(p.x[i] * 400); }
    u8(ops.length); for (const q of ops) { i16(q[0] * 400); i16(q[1] * 400); u8(q[2] * 200); u8(q[3] * 255); } this.ws.send(B.slice(0, o)); if (this.evs.length) { this.send({ t: 'ev', s: this.seq, l: this.evs }); this.evs = []; } if (S.clodV !== this.cv && this.seq % 20 === 0) { this.cv = S.clodV; this.send({ t: 'clods', l: S.clods.map(c => [c.x, c.z, c.r, c.h, c.a].map(v => Math.round(v * 1000) / 1000)) }); }
  }
  bin(B) { if (!this.cli || !this.playing || B.byteLength < 70) return; this.buf.push(B); if (this.buf.length > 45) this.buf.splice(0, this.buf.length - 6); this.seen = performance.now(); }
  apply(B) {
    const S = this.h.sim(), A = S.all, D = new DataView(B); let o = 0; const u8 = () => D.getUint8(o++), i16 = () => { o += 2; return D.getInt16(o - 2); }, f = () => { o += 4; return D.getFloat32(o - 4); }, at = i => i === 255 ? null : A[i] || null; if (u8() !== 2) { if (!this.oldT) { this.oldT = 1; this.h.toast('Versions différentes : mettez tous le jeu à jour'); } return; } if (u8() !== A.length) return; const ck = [0, 2, 4, 6].map(i => D.getUint16(o + i)); o += 8; this.ack(ck[this.slot | 0]); const seq = D.getUint32(o); o += 4; S.clock = f(); S.time = f(); S.state = STATES[u8()] || 'play'; S.cheer = u8() - 1; S.score[0] = u8(); S.score[1] = u8(); S.owner = at(u8()); const b = S.ball; b.holder = at(u8()); const st = SETS[u8()] || '', tk = at(u8()), face = f(); S.taker = S.state === 'set' ? tk : null; S.set = st ? { type: st, face } : null;
    b.px = b.x; b.py = b.y; b.pz = b.z; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k] = f(); for (const k of ['wx', 'wy', 'wz']) b[k] = i16() / 50; if (Math.hypot(b.x - b.px, b.z - b.pz) > 4) { b.px = b.x; b.py = b.y; b.pz = b.z; } const w = S.wx; w.kind = KINDS[u8()] || 'soleil'; for (const k of ['cloud', 'rain', 'wind', 'wet', 'snowing', 'snow']) w[k] = u8() / 255; w.a = f(); this.h.env(w);
    for (const p of A) { p.h = i16() / 1000; const g = u8(); p.stun = g & 1 ? .5 : 0; p.fly = g & 2 ? 1 : 0; p.callT = g & 4 ? Math.max(.3, p.callT || 0) : 0; p.card = g & 8 ? 1 : 0; p.burnt = g & 16 ? 1 : 0; p.human = !!(g & 32); p.leap = g & 64 ? 1 : 0; p.cc = u8(); p.dirt = u8() / 255; p.torn = u8() / 255; p.shoe = u8(); p.stam = u8() / 255; const q = at(u8()), k = u8(), t = u8() / 60; p.pull = q ? { q, k, t } : null; const far = { v: 0 }; p.px.set(p.x); for (let i = 0; i < 45; i++) { const x = i16() / 400; if (Math.abs(x - p.x[i]) > 2.5) far.v = 1; p.x[i] = x; } if (far.v) p.px.set(p.x); for (let i = 0; i < 45; i++) p.v[i] = (p.x[i] - p.px[i]) * RATE; p.com(); }
    let n = u8(); while (n-- > 0) { const x = i16() / 400, z = i16() / 400, r = u8() / 200, a = u8() / 255; S.wearRaw(x, z, r, a); }
    while (this.evq.length && this.evq[0].s <= seq + 1) for (const e of this.evq.shift().l) { const q = {}; for (const k in e) q[k] = e[k] && typeof e[k] === 'object' ? A[e[k].$] : e[k]; if (['kick', 'call', 'trap', 'skill', 'goal'].includes(q.t) || true) S.events.push(q); }
  }
  clientTick(dt) { // lecture reguliere, avec un petit tampon contre les a-coups du reseau
    const S = this.h.sim(); this.inT += dt; if (this.inT > .9 / RATE) { this.inT = 0; const i = S.me.inp; this.send({ i: [+i.x.toFixed(2), +i.z.toFixed(2), +!!i.sprint], k: Math.floor(performance.now()) % 65536 }); } this.predit(dt);
    const n = this.buf.length, B = this.marge; if (!this.run) { if (n >= Math.ceil(B)) this.run = true; else return 1; } this.cur += dt * RATE * Math.min(2.2, Math.max(.85, 1 + (n - B) * (n > B ? .12 : .05))); while (this.cur >= 1) { if (!this.buf.length) { this.cur = 1; this.run = false; this.marge = Math.min(9, this.marge + 1.2); if (performance.now() - this.seen > 1500 && !this.slowT) { this.slowT = setTimeout(() => this.slowT = 0, 6000); this.h.toast('Connexion lente…'); } break; } this.cur -= 1; this.apply(this.buf.shift()); }
    const b = { ...S.ball, holder: S.ball.holder }; for (let i = 0; i < 4; i++) S.nets.step(dt / 4, { ...b }, S.all, 0, 0); this.marge = Math.max(1.5, this.marge - dt * .12); return Math.min(1, this.cur);
  }
  // ---------- mon joueur reagit tout de suite ----------
  // l'ecran montre l'hote avec un peu de retard : on ajoute ce que mes commandes ont deja produit depuis
  raz() { this.marge = 2; this.hi = []; this.lv = { x: 0, z: 0 }; this.off = { x: 0, z: 0 }; this.ret = .1; }
  ack(k) { if (!k) return; const d = (Math.floor(performance.now()) % 65536 - k + 65536) % 65536 / 1000; if (d < 1.5) this.ret += (d - this.ret) * .1; }
  predit(dt) {
    const S = this.h.sim(), p = S.me, i = p.inp, v = this.lv, libre = (S.state === 'play' || S.state === 'reset') && p.stun <= 0 && p.fly <= 0 && S.taker !== p && S.ball.holder !== p, l = Math.hypot(i.x, i.z) || 1, top = (i.sprint ? 7.5 : 5.2) * (S.owner === p ? .93 : 1) * Math.min(1, l) / l; if (!libre) { v.x = p.c.vx; v.z = p.c.vz; }
    else { const gx = (i.x * top - v.x) * 8, gz = (i.z * top - v.z) * 8, a = Math.hypot(gx, gz), q = a > 13 ? 13 / a : 1; v.x += gx * q * dt; v.z += gz * q * dt; }
    const n = performance.now(); this.hi.push([n, v.x, v.z, dt]); while (this.hi.length && n - this.hi[0][0] > this.ret * 1000) this.hi.shift(); let x = 0, z = 0; if (libre) for (const h of this.hi) { x += h[1] * h[3]; z += h[2] * h[3]; } const m = Math.hypot(x, z), q = m > 1.6 ? 1.6 / m : 1, k = 1 - Math.exp(-(libre ? 22 : 7) * dt); this.off.x += (x * q - this.off.x) * k; this.off.z += (z * q - this.off.z) * k;
  }
  // ---------- ecrans ----------
  show() { this.vis = true; this.err = ''; this.draw(); }
  draw() {
    if (!this.vis || this.playing) return; const L = this.list, me = this.h.me(), face = q => `<li><i class="mug" style="width:84px;height:84px;background-image:url(${this.h.thumb(q.look)})"></i><b>${esc(q.name)}</b><small>${q.id === 0 ? 'Hôte' : q.id === this.id ? 'Toi' : 'Prêt'}</small></li>`, head = '<header><h2>Jouer ensemble</h2></header>';
    const html = this.on ? `${head}<p>Donne ce code à ta famille. Dans l'appli : <b>Jouer ensemble</b>, puis <b>Rejoindre</b>.</p><div class="code">${esc(this.code)}</div><ul class="heads salon">${L.map(face).join('')}${'<li class="vide"><i class="mug" style="width:84px;height:84px"></i><b>Libre</b><small>&nbsp;</small></li>'.repeat(Math.max(0, 4 - L.length))}</ul>${this.host ? `<button class="go" data-o="go" ${L.length < 2 ? 'disabled' : ''}>${L.length < 2 ? 'En attente d\'un joueur…' : `Lancer à ${L.length} contre l'ordinateur`}</button>` : '<p class="nt" style="text-align:center">L\'hôte va lancer la partie…</p>'}<button class="txt" data-o="quit">Quitter la partie</button>`
      : `${head}<p>De 2 à 4 joueurs dans la même équipe, contre l'ordinateur. Tu joues avec <b>${esc(me.name)}</b>.</p>${this.err ? `<p class="warn">${esc(this.err)}</p>` : ''}${this.wait ? '<p class="nt">Connexion au serveur Lumio…</p>' : `<button class="go" data-o="new">Créer une partie</button><label>Code de la partie<input id="cod" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD"></label><button class="go alt" data-o="join">Rejoindre</button>`}<button class="txt" data-o="back">Menu principal</button>`;
    this.h.screen(html, k => { if (k === 'new') this.create(); else if (k === 'join') { const c = (document.getElementById('cod')?.value || '').toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) this.join(c); else { this.err = 'Le code a 4 lettres.'; this.draw(); } } else if (k === 'go' && L.length > 1) this.launch(); else if (k === 'quit') { this.leave(); this.err = ''; this.draw(); } else if (k === 'back') { this.leave(); this.vis = false; this.h.home(); } });
  }
}
export const netUrl = u => { URLS[0] = u; };
