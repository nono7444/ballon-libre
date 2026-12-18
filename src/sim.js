import { pose } from './anim.js';
import { Nets } from './net.js';
// Moteur du match : corps physiques (particules + os), ballon libre, IA. Aucun affichage ici.
export const PBX = 9.5, PBZ = 9.5, PS = 7; // surface et point de penalty
export const W = 48, L = 72, GW = 2.7, GH = 2.25, GD = 1.7, BR = 0.125, MX = 4, MZ = 5, XW = W / 2 + 4.2, ZW = L / 2 + 5.2; // marges autour du terrain
export const HEAD = 0, NECK = 1, SHL = 2, SHR = 3, ELL = 4, ELR = 5, HAL = 6, HAR = 7, PEL = 8, HIL = 9, HIR = 10, KNL = 11, KNR = 12, FTL = 13, FTR = 14, N = 15;
export const MASS = [5, 8, 5, 5, 2, 2, 1, 1, 12, 6, 6, 4, 4, 2, 2], MT = MASS.reduce((a, b) => a + b);
const IM = MASS.map(m => 1 / m);
const RAD = [.13, .1, .09, .09, .05, .05, .05, .05, .13, .1, .1, .065, .065, .075, .075];
export const REST = [0, 1.64, 0, 0, 1.42, 0, .185, 1.4, 0, -.185, 1.4, 0, .23, 1.135, 0, -.23, 1.135, 0, .25, .885, .02, -.25, .885, .02, 0, .95, 0, .1, .92, 0, -.1, .92, 0, .11, .5, .01, -.11, .5, .01, .11, .09, 0, -.11, .09, 0];
const rd = (a, b) => Math.hypot(REST[a * 3] - REST[b * 3], REST[a * 3 + 1] - REST[b * 3 + 1], REST[a * 3 + 2] - REST[b * 3 + 2]);
const BONES = [[HEAD, NECK], [HEAD, SHL], [HEAD, SHR], [NECK, SHL], [NECK, SHR], [SHL, SHR], [NECK, PEL], [PEL, HIL], [PEL, HIR], [HIL, HIR], [SHL, HIL], [SHR, HIR], [SHL, HIR], [SHR, HIL], [SHL, ELL], [SHR, ELR], [ELL, HAL], [ELR, HAR], [HIL, KNL], [HIR, KNR], [KNL, FTL], [KNR, FTR]].map(([a, b]) => [a, b, rd(a, b)]);
export const L1 = rd(HIL, KNL), L2 = rd(KNL, FTL);
// capsules : a, b, rayon
const CAPS = [[NECK, PEL, .17], [HEAD, HEAD, .14], [HIL, KNL, .085], [HIR, KNR, .085], [KNL, FTL, .07], [KNR, FTR, .07]];
const BCAPS = [...CAPS, [SHL, ELL, .06], [SHR, ELR, .06], [ELL, HAL, .06], [ELR, HAR, .06]];
const G = 9.81, SUB = 4;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t), hyp = Math.hypot;
export const angDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
export const WC = .25, WX = W + 2 * MX, WZ = L + 2 * MZ, WNX = WX / WC, WNZ = WZ / WC;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

export const LEVELS = {
  facile: { speed: .84, react: .4, dive: 3.6, err: 1.5, tackle: .25, steal: 1, think: .5, calm: 2.6, gap: 3.4, bite: 2.8 },
  normal: { speed: .94, react: .32, dive: 4.3, err: .8, tackle: .34, steal: .7, think: .33, calm: 2.2, gap: 2.9, bite: 2.3 },
  difficile: { speed: 1.02, react: .23, dive: 5.5, err: .5, tackle: .42, steal: .45, think: .2, calm: .9, gap: 2.1, bite: 1.3 },
};

const debout = d => d && (d.k === 'croix' || d.k === 'jambe'); // parades sans plongeon
const gs = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; // hasard en cloche
// valeur d'une piste d'images cles, avec des passages lisses
export const track = (k, u) => { let i = 0; while (i < k.length - 2 && u > k[i + 1][0]) i++; const a = k[i], b = k[Math.min(k.length - 1, i + 1)], t = smooth(clamp((u - a[0]) / (b[0] - a[0] || 1), 0, 1)); return a.slice(1).map((v, n) => v + ((b[n + 1] ?? 0) - v) * t); };
// gestes : duree, ballon (cote, devant, hauteur), allure (avance, pas de cote), tour de corps, sortie (instant, vitesse devant, cote, haut)
// cote positif = cote de sortie du geste
export const TRICKS = {
  passement: { dur: .78, foo: .4, side: -1, ball: [[0, .02, .5], [.55, 0, .52], [.72, .06, .55], [1, .5, .85]], move: [[0, .95, 0], [.3, .7, -1.2], [.55, .6, -.8], [.75, .8, 2.6], [1, 1.1, 2.8]] },
  croqueta: { dur: .5, foo: .45, side: -1, ball: [[0, -.2, .42], [.16, -.2, .44], [.5, .3, .4], [.62, .34, .4], [1, .3, .85]], move: [[0, .8, 0], [.2, .45, 3], [.5, .4, 5.6], [.75, .8, 3.5], [1, 1.1, 1]] },
  elastico: { dur: .56, foo: .55, side: -1, ball: [[0, -.06, .48], [.18, -.1, .5], [.46, -.46, .56], [.54, -.44, .56], [.78, .3, .6], [1, .55, .8]], move: [[0, .85, 0], [.4, .6, -2.4], [.6, .6, .5], [.8, .9, 4.6], [1, 1.1, 3.4]] },
  crochet: { dur: .46, foo: .4, side: -1, ball: [[0, -.08, .55], [.3, -.06, .62], [.55, .22, .38], [1, .62, .2]], move: [[0, .9, 0], [.3, .35, 0], [.6, .15, 2.6], [1, .1, 4.8]], turn: [[0, 0], [.25, .1], [.7, 1.15], [1, 1.5]] },
  rateau: { dur: .72, foo: .35, ball: [[0, .08, .5], [.24, .08, .52], [.55, .1, .02], [1, .12, -.62]], move: [[0, .7, 0], [.25, .1, 0], [.55, -.35, 0], [1, -.95, 0]], turn: [[0, 0], [.35, .25], [.8, 2.6], [1, Math.PI]] },
  roulette: { dur: .74, foo: .42, ball: [[0, 0, .46], [.22, 0, .4], [.5, -.16, .16], [.75, .05, .3], [1, .12, .75]], move: [[0, .85, 0], [.3, .6, 1.2], [.6, .65, 2], [1, 1.05, .6]], turn: [[0, 0], [.12, .3], [.85, 5.9], [1, 2 * Math.PI]] },
  corps: { dur: .5, foo: .42, side: -1, ball: [[0, .04, .5], [.5, .04, .54], [.7, .16, .56], [1, .55, .85]], move: [[0, .9, 0], [.35, .7, -2.6], [.6, .75, 1], [.8, 1, 4.2], [1, 1.1, 3]] },
  feinte: { dur: .62, foo: .6, ball: [[0, .1, .5], [.55, .1, .52], [.75, .14, .5], [1, .5, .65]], move: [[0, .7, 0], [.35, .25, 0], [.6, .2, 0], [.8, .6, 2.6], [1, 1, 2.6]] },
  pont: { dur: .42, foo: .75, side: 1, ball: [[0, .04, .5], [.35, .02, .6], [1, 0, 1]], move: [[0, 1, 0], [.4, .9, 1.5], [1, 1.2, 2.4]], out: [.36, 8.6, 0, 0] },
  sombrero: { dur: .55, foo: .7, lift: 1, ball: [[0, .04, .5], [.3, .04, .36], [.46, .04, .48, .16], [1, .04, .9, 1]], move: [[0, .7, 0], [.35, .4, 0], [.6, .7, .6], [1, 1.15, .4]], out: [.5, 3.6, 0, 5.7] },
  arc: { dur: .86, foo: .6, lift: 1, ball: [[0, .02, .36], [.22, .04, .1], [.42, .08, -.16, .12], [.62, .08, -.3, .42], [1, .05, .3, 1.6]], move: [[0, .7, 0], [.3, .65, 0], [.7, .8, 0], [1, 1.15, 0]], out: [.66, 4.4, 0, 6.2] },
};
export class Player {
  constructor(team, idx, keeper) {
    this.team = team; this.idx = idx; this.keeper = keeper; this.human = false;
    this.x = new Float64Array(N * 3); this.v = new Float64Array(N * 3); this.o = new Float64Array(N * 3); this.px = new Float64Array(N * 3);
    this.t = new Float64Array(N * 3); this.tv = new Float64Array(N * 3);
    this.c = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
    this.stam = 1; this.dirt = 0; this.torn = 0; this.shoe = 0; this.cel = ['genoux', 'avion', 'salto', 'danse', 'robot'][Math.random() * 5 | 0]; this.side = idx % 2 ? 1 : -1; this.lv = [0, 0]; this.place(0, 0, 0);
  }
  place(x, z, h) {
    const s = Math.sin(h), c = Math.cos(h);
    for (let i = 0; i < N; i++) {
      const a = REST[i * 3], b = REST[i * 3 + 2];
      this.x[i * 3] = x + a * c + b * s; this.x[i * 3 + 1] = REST[i * 3 + 1]; this.x[i * 3 + 2] = z - a * s + b * c;
    }
    this.v.fill(0); this.lv[0] = this.lv[1] = 0; this.fly = 0; this.kind = null; this.run = 0; this.spot = null; this.thr = null; this.skill = null; this.skCd = 0; this.fool = 0; this.floppy = 0; this.wall = false; this.trap = null; this.pull = null; this.pulled = 0; this.vex = null; this.kn = 0; this.flip = 0; this.duck = 0; this.unb = 0; this.hu = null; this.hn = null; this.limp = 0; this.leap = 0; this.bike = null; this.so = null; this.soCd = rnd(3); this.o.set(this.x); this.px.set(this.x); this.t.set(this.x); this.tv.fill(0);
    this.h = h; this.m = 1; this.ph = rnd(); this.stun = 0; this.up = 0; this.kick = null; this.queue = null; this.slide = 0; this.slideCd = 0; this.dive = null; this.air = 0;
    this.touch = 0; this.reach = 0; this.want = { x: 0, z: 0, sprint: false }; this.next = 0; this.plan = null; this.lx = 0; this.lz = 0; this.react = 0; this.hold = 0; this.face = null; this.noBall = 0; this.falls = this.falls || 0; this.com();
  }
  com() {
    const c = this.c; c.x = c.y = c.z = c.vx = c.vy = c.vz = 0;
    for (let i = 0; i < N; i++) { const m = MASS[i] / MT, k = i * 3; c.x += this.x[k] * m; c.y += this.x[k + 1] * m; c.z += this.x[k + 2] * m; c.vx += this.v[k] * m; c.vy += this.v[k + 1] * m; c.vz += this.v[k + 2] * m; }
    return c;
  }
  get ok() { return !this.hu && this.stun <= 0 && this.up <= 0 && !this.dive && this.slide <= 0 && this.m > .55; }
  // Chute avec elan : salto (les pieds partent devant), toupie ou plat ventre
  launch(t, kind, dx, dz, pow, keep = .5) {
    this.fall(t); const c = this.com(), l = hyp(dx, dz) || 1; dx /= l; dz /= l; const s = kind === 'flop' ? -1 : 1, w = kind === 'spin' ? 0 : (4.5 + 5.5 * pow) * s, wy = kind === 'spin' ? (8 + 5 * pow) * (Math.random() < .5 ? -1 : 1) : rnd(-2, 2), wx = -dz * w, wz = dx * w, up = 1.7 + 2.5 * pow, ps = 1 + 2.4 * pow;
    for (let i = 0; i < N; i++) { const j = i * 3, X = this.x[j] - c.x, Y = this.x[j + 1] - c.y, Z = this.x[j + 2] - c.z; this.v[j] = c.vx * keep + dx * ps + wy * Z - wz * Y; this.v[j + 1] = up + wz * X - wx * Z; this.v[j + 2] = c.vz * keep + dz * ps + wx * Y - wy * X; }
    this.fly = 1.1; this.kind = kind;
  }
  fall(t) { if (this.stun <= 0) this.falls++; this.stun = Math.max(this.stun, t); this.m = .02; this.kick = null; this.queue = null; this.slide = 0; this.up = 0; this.dive = null; this.air = 0; this.skill = null; this.thr = null; this.leap = 0; this.bike = null; this.so = null; this.soCd = rnd(3); this.trap = null; this.pull = null; this.kn = 0; this.flip = 0; this.unb = 1; this.hu = null; }

  pose(dt, ball, cheer) { pose(this, dt, ball, cheer); }
}

export class Ball {
  constructor() { this.x = 0; this.y = BR; this.z = 0; this.vx = this.vy = this.vz = 0; this.wx = this.wy = this.wz = 0; this.px = 0; this.py = BR; this.pz = 0; this.holder = null; }
  set(x, y, z) { this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; this.holder = null; }
  get speed() { return hyp(this.vx, this.vy, this.vz); }
}
export const env = { wx: 0, wz: 0, wet: 0, snow: 0 };
function ballForces(b, dt) {
  if (b.y > .35) { b.vx += env.wx * dt; b.vz += env.wz * dt; }
  // trainee : forte a basse vitesse, elle chute d'un coup quand l'air accroche (vers 12 m/s)
  const s = hyp(b.vx, b.vy, b.vz), d = .0685 * s * (.17 + .25 / (1 + Math.exp((s - 11.5) / 1.5))), K = .0055, f = 1 - .12 * dt; b.wx *= f; b.wy *= f; b.wz *= f; const { vx, vy, vz } = b;
  b.vx += (-d * vx + K * (b.wy * vz - b.wz * vy)) * dt; b.vy += (-d * vy - G + K * (b.wz * vx - b.wx * vz)) * dt; b.vz += (-d * vz + K * (b.wx * vy - b.wy * vx)) * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
}
function ballGround(b, dt, ev) {
  if (b.y > BR) return;
  b.y = BR;
  // au contact, le dessous du ballon frotte l'herbe : l'effet freine, relance ou fait rouler
  const v = -b.vy, hit = v > .45, e = hit ? clamp(.72 - .011 * v, .42, .72) - .16 * env.wet - .24 * env.snow : 0, mu = .62 - .3 * env.wet - .15 * env.snow, ux = b.vx + b.wz * BR, uz = b.vz - b.wx * BR, u = hyp(ux, uz);
  if (u > 1e-4) { const k = Math.min(hit ? mu * (1 + e) * v : mu * G * dt, .4 * u) / u; b.vx -= ux * k; b.vz -= uz * k; b.wx += uz * k / (BR * .667); b.wz -= ux * k / (BR * .667); }
  if (hit) { if (ev) { if (v > 1.1) ev({ t: 'bounce', v }); b.vx += gs() * .035 * v; b.vz += gs() * .035 * v; } b.vy = v * e; b.wy *= .75; }
  else { b.vy = 0; const s = hyp(b.vx, b.vz); if (s > 0) { const q = Math.max(0, s - (1.1 + .2 * s) * (1 - .38 * env.wet) * (1 + .75 * env.snow) * dt) / s; b.vx *= q; b.vz *= q; b.wx *= q; b.wz *= q; if (ev && s > 5 && Math.random() < s * .035 * dt) b.vy = rnd(.3, .46 + s * .02); } b.wy *= 1 - 2 * dt; }
}
const probe = new Ball();
// Cherche la vitesse initiale qui amene le ballon sur la cible malgre trainee et effet
export function solveShot(b, tx, ty, tz, speed, spin, back = 0) {
  const sx = env.wx, sz = env.wz; env.wx = env.wz = 0; // le vent devie vraiment les tirs
  const dx = tx - b.x, dz = tz - b.z, d = hyp(dx, dz) || .01, base = Math.atan2(dx, dz); let ang = base, vy = (ty - b.y) / (d / speed) + .5 * G * d / speed, r;
  for (let n = 0; n < 7; n++) {
    vy = clamp(vy, -speed * .5, speed * .92); const vh = Math.sqrt(Math.max(4, speed * speed - vy * vy));
    Object.assign(probe, { x: b.x, y: b.y, z: b.z, vx: Math.sin(ang) * vh, vy, vz: Math.cos(ang) * vh, wx: -Math.cos(ang) * back, wy: spin, wz: Math.sin(ang) * back });
    r = { vx: probe.vx, vy, vz: probe.vz };
    let t = 0, al = 0, la = 0; while (t < 3) { ballForces(probe, 1 / 90); t += 1 / 90; const X = probe.x - b.x, Z = probe.z - b.z; al = (X * dx + Z * dz) / d; la = (X * dz - Z * dx) / d; if (al >= d) break; }
    r.t = t; ang -= la / d * .9; vy += (ty - probe.y) / Math.max(t, .15) * .9;
  }
  env.wx = sx; env.wz = sz; return r;
}
const SKY = { soleil: { cloud: .08, rain: 0, wind: .12 }, nuages: { cloud: .42, rain: 0, wind: .2 }, pluie: { cloud: .86, rain: .5, wind: .62, wet: .6 }, neige: { cloud: .72, rain: 0, snow: .5, wind: .2, cover: .42 } }; // un seul temps par match

export class Sim {
  constructor(level = 'normal', mode = 'match', duration = 180, two = null, cfg = {}) {
    this.level = cfg.level || LEVELS[level]; this.cfg = cfg; this.mode = mode; this.ball = new Ball(); this.events = []; this.players = []; this.score = [0, 0]; this.time = duration; this.state = 'kickoff'; this.st = 0; this.clock = 0; this.cheer = -1;
    const out = mode === 'match' ? cfg.size || 5 : 1;
    for (let i = 0; i < out; i++) this.players.push(new Player(0, i, false)); this.players.push(new Player(0, 9, true));
    if (mode === 'match') for (let i = 0; i < out; i++) this.players.push(new Player(1, i, false)); this.players.push(new Player(1, 9, true));
    if (mode !== 'match') this.players.splice(1, 1);
    this.all = this.players.slice(); if (mode === 'match') { this.ref = new Player(2, 4, false); this.ref.ref = true; this.ref.tg = [5, 0]; this.ref.puff = 0; this.ref.falseT = rnd(14, 26); this.all.push(this.ref); }
    const r0 = Math.random(), kind = cfg.sky || (r0 < .6 ? 'soleil' : r0 < .8 ? 'pluie' : 'neige'), S0 = SKY[kind]; this.wx = { kind, left: rnd(45, 80), cloud: S0.cloud, rain: S0.rain * .6, wind: S0.wind, wet: S0.wet ? .4 : 0, snowing: S0.snow || 0, snow: S0.cover || 0, a: rnd(6.28) }; env.wx = env.wz = 0; env.wet = this.wx.wet; env.snow = this.wx.snow;
    this.nets = new Nets(); this.puddles = []; for (let i = 0; i < 7; i++) this.puddles.push({ x: rnd(-W / 2 + 3, W / 2 - 3), z: rnd(-L / 2 + 5, L / 2 - 5), r: rnd(.9, 1.9) });
    this.me = this.players[0]; this.me.human = true; this.humans = [this.me]; if (two && mode === 'match') { this.me2 = this.players.find(p => two === 'versus' ? p.team === 1 && p.idx === 0 : p.team === 0 && p.idx === 1); this.me2.human = true; this.humans.push(this.me2); } if (cfg.gk && !two && mode === 'match' && !cfg.humans) { this.me.human = false; this.me = this.players.find(p => p.keeper && p.team === 0); this.me.human = true; this.humans = [this.me]; } if (cfg.humans) { this.humans = this.players.slice(0, cfg.humans); for (const p of this.humans) p.human = true; this.me = this.players[cfg.me || 0]; } for (const p of this.players) { const T = cfg.teams && cfg.teams[p.team], q = T && (p.keeper ? T.gk : T.players[p.idx]); if (q) { p.s = q.stats; p.info = q; } const g = k => p.s ? clamp((p.s[k] - 60) / 40, -1.2, 1) : 0; p.f = { vit: g('vit'), tir: g('tir'), pas: g('pas'), dri: g('dri'), tac: g('tac'), phy: g('phy'), ref: g('ref'), plo: g('plo') }; }
    if (this.ref) this.ref.f = { vit: 0, tir: 0, pas: 0, dri: 0, tac: 0, phy: -.5, ref: 0, plo: 0 }; for (const p of this.all) p.inp = { x: 0, z: 0, sprint: false };
    this.fifa = !!cfg.fifa && mode === 'match' && this.humans.length === 1 && !cfg.humans && !cfg.gk; // a plusieurs, chacun garde son joueur
    this.path = []; this.wear = new Float32Array(WNX * WNZ); this.wearV = 0; this.clods = []; this.clodV = 0; for (let i = 0; i < 24; i++) this.clod(rnd(-W / 2 + 1, W / 2 - 1), rnd(-L / 2 + 1.5, L / 2 - 1.5), true); this.owner = null; this.lastTeam = 0; this.lastTouch = null; this.kickoff(0);
  }
  ev(e) { this.events.push(e); }
  get input() { return this.me.inp; } set input(v) { this.me.inp = v; }
  kickoff(team) {
    this.state = 'kickoff'; this.st = 1.1; this.cheer = -1; this.ball.set(0, BR, 0); this.owner = null; this.kt = team; this.inNet = false; this.set = null; this.taker = null; if (this.fifa) for (const p of this.humans.slice()) if (p.human && this.lone(p)) this.swap(p, this.players.find(q => q.team === p.team && q.idx === 0 && !q.keeper));
    if (this.mode !== 'match') { this.ball.set(rnd(-4, 4), BR, rnd(4, 9)); }
    for (const p of this.players) {
      const s = p.team ? -1 : 1; let x, z;
      if (p.keeper) { x = 0; z = -s * (L / 2 - .7); }
      else if (this.mode !== 'match') { x = this.ball.x; z = this.ball.z - 2; }
      else { const k = p.team === team, q = [[0, k ? .95 : 6.5], [k ? 5 : 7, k ? 1.2 : 6], [k ? -3 : 0, k ? 8 : 12], [9, 20], [-9, 20]][p.idx] || [0, 24]; x = q[0]; z = -s * q[1]; }
      p.place(x, z, s > 0 ? 0 : Math.PI);
    }
    if (this.ref) { this.ref.place(5.5, team ? -2 : 2, -Math.PI / 2); this.foul = null; }
  }
  goalZ(team) { return team ? -L / 2 : L / 2; } // but vise par l'equipe

  step(dt) {
    this.clock += dt; this.st -= dt; const b = this.ball;
    if (this.state === 'kickoff' && this.st <= 0) { this.state = 'play'; this.ev({ t: 'whistle' }); }
    else if (this.state === 'goal' && this.st <= 0) this.time <= 0 ? this.end() : this.kickoff(1 - this.scorer);
    else if (this.state === 'reset' && this.st <= 0) this.kickoff(0);
    else if ((this.state === 'out' || this.state === 'foul') && this.st <= 0) this.setup();
    if (this.state === 'play' && this.mode === 'match') { this.time -= dt; if (this.time <= 0) { this.time = 0; this.end(); } }
    b.px = b.x; b.py = b.y; b.pz = b.z; for (const p of this.all) { p.px.set(p.x); p.com(); } this.weather(dt);
    if (this.owner && this.owner !== this.ow0) { this.ow0 = this.owner; this.ownT = this.clock; } this.predict(); this.assign(); this.switching(); this.pulls(dt); if (this.state === 'play') this.aerial(dt);
    for (const p of this.all) this.control(p, dt);
    for (const p of this.all) p.pose(dt, b, this.cheer === p.team && !p.kick && (this.state === 'goal' || this.state === 'end'));
    const h = dt / SUB;
    for (let s = 0; s < SUB; s++) { for (const p of this.all) this.body(p, h); this.contacts(); for (const p of this.all) this.finish(p, h); this.moveBall(h); if (this.nets.step(h, b, this.all, env.wx * .4, env.wz * .4) && this.clock > (this.netT || 0)) { this.netT = this.clock + .5; this.ev({ t: 'net', v: b.speed }); } }
    for (const p of this.all) { this.ground(p, dt); this.bonk(p); } if (this.state === 'play') { this.possession(dt); this.outs(); } if (b.y < .4 && !b.holder) b.dirt = 0;
    if (this.mode !== 'match' && this.state === 'play' && b.holder) { this.state = 'reset'; this.st = 1.1; }
  }
  weather(dt) {
    const w = this.wx, T = SKY[w.kind], k = 1 - Math.exp(-.12 * dt), e = 1 - Math.exp(-.02 * dt); w.left -= dt; w.cloud += (T.cloud - w.cloud) * k; w.rain += (T.rain * (.8 + .2 * Math.sin(this.clock * .11)) - w.rain) * k; w.wind += (T.wind - w.wind) * k; w.snowing += ((T.snow || 0) - w.snowing) * k; w.wet += ((T.wet || 0) - w.wet) * e; w.snow = env.snow = w.snow + ((T.cover || 0) - w.snow) * e;
    w.a += Math.sin(this.clock * .13) * .1 * dt; const f = w.wind * w.wind * 4.6 * (1 + .35 * Math.sin(this.clock * 1.7)); env.wx = Math.sin(w.a) * f; env.wz = Math.cos(w.a) * f; env.wet = w.wet;
    if (w.left <= 0) { w.left = rnd(50, 90); if (w.kind === 'soleil') w.kind = 'nuages'; else if (w.kind === 'nuages') w.kind = 'soleil'; }
  }
  puddle(x, z) { const l = clamp((env.wet - .35) * 1.6, 0, 1); if (!l) return false; for (const p of this.puddles) if (hyp(x - p.x, z - p.z) < p.r * l * .85) return true; return false; }
  end() { this.state = 'end'; this.st = 1e9; this.cheer = this.score[0] > this.score[1] ? 0 : this.score[1] > this.score[0] ? 1 : -1; this.ev({ t: 'end' }); }

  // ---------- corps ----------
  body(p, h) {
    const { x, v, o, t, tv, c } = p; p.com(); const m = p.m, free = p.dive || p.air > 0, K0 = 900 * m * m, D0 = 46 * m;
    const w = p.want; let ax = 0, az = 0;
    if (!free && p.stun <= 0) { const lim = (p.slide > 0 ? 16 : 13) * m, gx = (w.vx - c.vx) * 8, gz = (w.vz - c.vz) * 8, a = hyp(gx, gz), q = a > lim ? lim / a : 1; ax = gx * q; az = gz * q; }
    const cy = free ? c.y - p.my : 0;
    const soft = p.floppy > 0 && !(p.thr && p.thr.t < .72) ? .04 : p.thr ? .6 : 1;
    for (let i = 0; i < N; i++) {
      const j = i * 3; o[j] = x[j]; o[j + 1] = x[j + 1]; o[j + 2] = x[j + 2]; let fx = ax, fy = -G, fz = az;
      if (m > .05) {
        const arm = soft < 1 && i >= ELL && i <= HAR, K = arm ? K0 * soft : K0, D = arm ? D0 * Math.sqrt(soft) * .6 : D0;
        fx += (c.x + t[j] - x[j]) * K + (c.vx + tv[j] - v[j]) * D; fz += (c.z + t[j + 2] - x[j + 2]) * K + (c.vz + tv[j + 2] - v[j + 2]) * D;
        fy += (cy + t[j + 1] - x[j + 1]) * K + ((free ? c.vy : 0) + tv[j + 1] - v[j + 1]) * D + (free ? 0 : G * m);
      }
      const d = p.stun > 0 ? 1 - .8 * h : 1; v[j] = (v[j] + fx * h) * d; v[j + 1] = (v[j + 1] + fy * h) * d; v[j + 2] = (v[j + 2] + fz * h) * d;
      x[j] += v[j] * h; x[j + 1] += v[j + 1] * h; x[j + 2] += v[j + 2] * h;
    }
    if (p.dive && !debout(p.dive) && !this.ball.holder && this.state === 'play') for (const i of p.dive.k === 'envol' ? [HAL, HAR] : [p.dive.s > 0 ? HAL : HAR]) { const b = this.ball, j = i * 3, dx = b.x - x[j], dy = b.y - x[j + 1], dz = b.z - x[j + 2], d = hyp(dx, dy, dz); if (d < 1.2) { const q = 5 / Math.max(d, .2) * h * 8; v[j] += dx * q; v[j + 1] += dy * q; v[j + 2] += dz * q; x[j] += dx * q * h; x[j + 1] += dy * q * h; x[j + 2] += dz * q * h; } }
    for (let it = 0; it < 3; it++) {
      for (const [a, b, r] of BONES) this.link(x, a, b, r, 1);
      // replis minimaux et genoux / coudes dans le bon sens
      this.min(x, HIL, FTL, .34); this.min(x, HIR, FTR, .34); this.min(x, SHL, HAL, .17); this.min(x, SHR, HAR, .17); this.min(x, KNL, KNR, .13); this.min(x, FTL, FTR, .13); this.min(x, HEAD, PEL, .56);
    }
    if (m < .6) this.joints(x);
  }
  link(x, a, b, r, k) { const i = a * 3, j = b * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = hyp(dx, dy, dz) || 1e-6, wa = IM[a], wb = IM[b], q = (d - r) / d * k / (wa + wb); x[i] += dx * q * wa; x[i + 1] += dy * q * wa; x[i + 2] += dz * q * wa; x[j] -= dx * q * wb; x[j + 1] -= dy * q * wb; x[j + 2] -= dz * q * wb; }
  min(x, a, b, r) { const i = a * 3, j = b * 3; if (hyp(x[j] - x[i], x[j + 1] - x[i + 1], x[j + 2] - x[i + 2]) < r) this.link(x, a, b, r, .6); }
  joints(x) {
    const ux = x[NECK * 3] - x[PEL * 3], uy = x[NECK * 3 + 1] - x[PEL * 3 + 1], uz = x[NECK * 3 + 2] - x[PEL * 3 + 2], sx = x[SHL * 3] - x[SHR * 3], sy = x[SHL * 3 + 1] - x[SHR * 3 + 1], sz = x[SHL * 3 + 2] - x[SHR * 3 + 2];
    let fx = sy * uz - sz * uy, fy = sz * ux - sx * uz, fz = sx * uy - sy * ux; const l = hyp(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
    for (const [a, k, b, s] of [[HIL, KNL, FTL, 1], [HIR, KNR, FTR, 1], [SHL, ELL, HAL, -1], [SHR, ELR, HAR, -1]]) {
      const d = ((x[k * 3] - (x[a * 3] + x[b * 3]) / 2) * fx + (x[k * 3 + 1] - (x[a * 3 + 1] + x[b * 3 + 1]) / 2) * fy + (x[k * 3 + 2] - (x[a * 3 + 2] + x[b * 3 + 2]) / 2) * fz) * s - .01;
      if (d < 0) { const q = -d * s * .25; x[k * 3] += fx * q; x[k * 3 + 1] += fy * q; x[k * 3 + 2] += fz * q; x[b * 3] -= fx * q; x[b * 3 + 1] -= fy * q; x[b * 3 + 2] -= fz * q; }
    }
  }
  contacts() {
    const P = this.all;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (Math.abs(a.c.x - b.c.x) > 1.9 || Math.abs(a.c.z - b.c.z) > 1.9) continue; if (a.gh === b && a.ghT > this.clock || b.gh === a && b.ghT > this.clock) continue;
      for (const A of CAPS) for (const B of CAPS) this.capsule(a, b, A, B);
    }
  }
  capsule(a, b, A, B) {
    const x = a.x, y = b.x, p1 = A[0] * 3, q1 = A[1] * 3, p2 = B[0] * 3, q2 = B[1] * 3;
    const d1x = x[q1] - x[p1], d1y = x[q1 + 1] - x[p1 + 1], d1z = x[q1 + 2] - x[p1 + 2], d2x = y[q2] - y[p2], d2y = y[q2 + 1] - y[p2 + 1], d2z = y[q2 + 2] - y[p2 + 2];
    const rx = x[p1] - y[p2], ry = x[p1 + 1] - y[p2 + 1], rz = x[p1 + 2] - y[p2 + 2], aa = d1x * d1x + d1y * d1y + d1z * d1z, ee = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz;
    let s = 0, t = 0;
    if (aa > 1e-8) { const c = d1x * rx + d1y * ry + d1z * rz; if (ee < 1e-8) s = clamp(-c / aa, 0, 1); else { const bb = d1x * d2x + d1y * d2y + d1z * d2z, dn = aa * ee - bb * bb; s = dn > 1e-8 ? clamp((bb * f - c * ee) / dn, 0, 1) : .5; t = (bb * s + f) / ee; if (t < 0) { t = 0; s = clamp(-c / aa, 0, 1); } else if (t > 1) { t = 1; s = clamp((bb - c) / aa, 0, 1); } } } else if (ee > 1e-8) t = clamp(f / ee, 0, 1);
    let nx = rx + d1x * s - d2x * t, ny = ry + d1y * s - d2y * t, nz = rz + d1z * s - d2z * t; const d = hyp(nx, ny, nz), R = A[2] + B[2]; if (d >= R || d < 1e-6) return;
    nx /= d; ny /= d; nz /= d;
    const va = a.v, vb = b.v, vn = -((lerp(va[p1], va[q1], s) - lerp(vb[p2], vb[q2], t)) * nx + (lerp(va[p1 + 1], va[q1 + 1], s) - lerp(vb[p2 + 1], vb[q2 + 1], t)) * ny + (lerp(va[p1 + 2], va[q1 + 2], s) - lerp(vb[p2 + 2], vb[q2 + 2], t)) * nz);
    const w1 = (1 - s) * (1 - s) * IM[A[0]] + s * s * IM[A[1]], w2 = (1 - t) * (1 - t) * IM[B[0]] + t * t * IM[B[1]], q = (R - d) * .5 / (w1 + w2);
    const push = (z, i, w) => { z[i] += nx * w; z[i + 1] += ny * w * .5; z[i + 2] += nz * w; };
    push(x, p1, q * (1 - s) * IM[A[0]]); push(x, q1, q * s * IM[A[1]]); push(y, p2, -q * (1 - t) * IM[B[0]]); push(y, q2, -q * t * IM[B[1]]);
    if (a.team !== b.team || vn > 5) this.impact(a, b, vn, A, B);
  }
  impact(a, b, vn, A, B) {
    if (this.state !== 'play') return;
    const foe = a.team !== b.team, hit = (p, q, P) => {
      if (p.stun > 0 || p.dive || this.ball.holder === p) return; const rx = q.c.vx - p.c.vx, rz = q.c.vz - p.c.vz, rv = hyp(rx, rz);
      if ((foe || q.team === 1) && q.slide > 0 && P[0] >= HIL && rv > 2.8) {
        if (foe && Math.random() < .4 * p.f.phy - .25 * q.f.tac) { p.m = .5; this.ev({ t: 'touch', v: 12 }); return; } const k = Math.random(), pow = clamp((rv - 3) / 7, .15, 1) * rnd(.75, 1.15) * (1 - .25 * p.f.phy), kind = k < .5 ? 'flip' : k < .78 ? 'spin' : 'flop'; p.launch(rnd(1, 1.45), kind, q.c.vx, q.c.vz, pow); const bl = this.ball, clean = q.gotBall || Math.min(hyp(bl.x - q.x[FTL * 3], bl.z - q.x[FTL * 3 + 2]), hyp(bl.x - q.x[FTR * 3], bl.z - q.x[FTR * 3 + 2])) < .5; this.down(p, foe ? kind : 'ami', pow, q); if (foe && !clean) this.callFoul(p, q);
      } else if (q.dive && q.dive.sup && hyp(q.c.vx, q.c.vz) > 2.6 && vn > .8) { p.launch(rnd(1, 1.3), Math.random() < .6 ? 'flip' : 'spin', q.c.vx, q.c.vz, rnd(.5, .95)); this.down(p, 'quille', .75, q); }
      else if (q.stun > 0 && q.fly > 0 && hyp(q.c.vx, q.c.vy, q.c.vz) > 3.2 && vn > 2 && this.clock > (p.dom || 0) && (p.dom = this.clock + 3, Math.random() < .5)) { p.launch(rnd(.8, 1.1), Math.random() < .5 ? 'spin' : 'flip', q.c.vx, q.c.vz, .25); this.down(p, 'domino', .3); }
      else if (foe && vn > 11.5 && P[0] <= HEAD + 1) { p.launch(.9, 'flip', rx, rz, .25); this.down(p, 'choc', .3); }
      else if (foe && vn > 3) p.m = Math.max(.45, p.m - (vn - 3) * .035);
    }; hit(a, b, A); hit(b, a, B);
  }
  down(p, kind, pow, by) { this.downs = (this.downs || []).filter(t => this.clock - t < 1.5); this.downs.push(this.clock); this.ev({ t: 'hit', v: 8, kind, pow, p, by, x: p.c.x, z: p.c.z, n: this.downs.length }); if (this.owner === p) this.owner = null; if (kind === 'figure') p.hn = 'visage'; else if (by && by.team !== p.team && !p.ref && (pow || 0) > .35 && Math.random() < .42) p.hn = this.wound(p); }
  wound(p) { const r = Math.random(); return r < .22 ? 'dos' : r < .42 ? 'cuisse' : r < .62 ? 'cote' : r < .84 ? 'cheville' : 'ventre'; }
  bonk(p) {
    const c = p.c; if (p.stun > 0 || p.dive || p.keeper || this.state === 'kickoff') return; const hw = XW - .25, hl = ZW - .25, go = (nx, nz, post) => { p.launch(1.1, 'flip', -nx, -nz, .12, .1); for (let i = 0; i < N; i++) { p.v[i * 3] += nx * 1.6; p.v[i * 3 + 2] += nz * 1.6; } this.ev({ t: post ? 'post' : 'wall', v: 9, body: 1 }); this.down(p, post ? 'poteau' : 'mur', .3); };
    if (Math.abs(c.x) > hw && Math.abs(p.lv[0]) > 6.1 && c.x * p.lv[0] > 0) go(-Math.sign(c.x), 0); else if (Math.abs(c.z) > hl && Math.abs(p.lv[1]) > 6.1 && c.z * p.lv[1] > 0) go(0, -Math.sign(c.z));
    else for (const sx of [-1, 1]) { const dx = c.x - sx * GW, dz = Math.abs(c.z) - L / 2, d = hyp(dx, dz); if (d < .3 && hyp(p.lv[0], p.lv[1]) > 3.6) return go(dx / (d || 1), dz / (d || 1) * Math.sign(c.z), 1); }
    p.lv[0] = c.vx; p.lv[1] = c.vz;
  }
  // usure de la pelouse (grille) et mottes de terre
  wearAt(x, z, r, a) { if (this.log) this.log.push([x, z, r, a]); this.wearRaw(x, z, r, a); }
  wearRaw(x, z, r, a) { a *= .62 + .3 * env.wet; const g = this.wear, n = Math.ceil(r / WC), cx = Math.floor((x + WX / 2) / WC), cz = Math.floor((z + WZ / 2) / WC); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = cx + i, Z = cz + j; if (X < 0 || Z < 0 || X >= WNX || Z >= WNZ) continue; const d = hyp((X + .5) * WC - WX / 2 - x, (Z + .5) * WC - WZ / 2 - z), k = 1 - d / (r + WC * .5); if (k > 0) g[Z * WNX + X] = Math.min(1, g[Z * WNX + X] + a * k); } this.wearV++; }
  wearGet(x, z) { const X = clamp(Math.floor((x + WX / 2) / WC), 0, WNX - 1), Z = clamp(Math.floor((z + WZ / 2) / WC), 0, WNZ - 1); return this.wear[Z * WNX + X]; }
  clod(x, z, big) { if (Math.abs(x) > W / 2 - .5 || Math.abs(z) > L / 2 - .6 || hyp(x, z) < 1) return; const c = { x, z, r: rnd(.11, .17) * (big ? 1.15 : 1), h: rnd(.035, .06) * (big ? 1.2 : 1), a: rnd(6.28) }; if (this.clods.length < 70) this.clods.push(c); else this.clods[24 + (this.ci = ((this.ci || 0) + 1) % 46)] = c; this.clodV++; }
  ground(p, dt) {
    const c = p.c, sp = hyp(c.vx, c.vz), st = p.ph < .5 ? 0 : 1; if (p.stun <= 0 && !p.dive && p.slide <= 0 && st !== p.ls && sp > 1.5) { p.ls = st; const f = (st ? FTL : FTR) * 3; this.wearAt(p.x[f], p.x[f + 2], .3, .1 + sp * .035); if (this.puddle(c.x, c.z)) this.ev({ t: 'splash', x: p.x[f], z: p.x[f + 2], n: 5, v: sp }); else if (sp > 6 && Math.random() < .25) this.ev({ t: 'dirt', x: p.x[f], z: p.x[f + 2], n: 2, vx: c.vx * .2, vz: c.vz * .2 }); }
    if (p.slide > 0 || (p.stun > 0 || p.dive) && c.y < .4 && sp > 1.2) { p.dz = (p.dz || 0) - dt; if (p.dz <= 0) { p.dz = .045; const f = p.slide > 0 ? FTL * 3 : PEL * 3; this.wearAt(p.x[f], p.x[f + 2], p.slide > 0 ? .3 : .2, p.slide > 0 ? .6 : .2); p.dirt = Math.min(1, p.dirt + (p.slide > 0 ? .022 : .016) * (1 + 1.4 * env.wet + this.wearGet(c.x, c.z)) * (1 - env.snow)); if (p.slide > 0) { this.ev({ t: 'dirt', x: p.x[f], z: p.x[f + 2], n: 3, vx: c.vx * .5, vz: c.vz * .5 }); if (env.wet > .4) this.ev({ t: 'splash', x: p.x[f], z: p.x[f + 2], n: 3, v: sp }); if (Math.random() < .09) this.clod(p.x[f] + rnd(-.3, .3), p.x[f + 2] + rnd(-.3, .3)); } } }
  }
  bump(h) { // le ballon vit avec la pelouse : herbe haute, terre nue, flaques, mottes
    const b = this.ball; if (b.y > BR + .09) return; const sp = hyp(b.vx, b.vz);
    if (b.y < BR + .02 && sp > .3) { const pd = this.puddle(b.x, b.z), k = pd ? 4.6 : .16 * (1 - this.wearGet(b.x, b.z)) * (1 - env.wet * .6), q = Math.max(0, 1 - k * h); b.vx *= q; b.vz *= q; if (pd && sp > 1.5 && Math.random() < 14 * h) this.ev({ t: 'splash', x: b.x, z: b.z, n: 4, v: sp }); else if (sp > 13 && Math.random() < 9 * h) this.ev({ t: 'grass', x: b.x, z: b.z, vx: b.vx * .2, vz: b.vz * .2 }); }
    for (const c of this.clods) { const dx = b.x - c.x, dz = b.z - c.z, d = hyp(dx, dz), R = c.r + .05; if (d >= R) continue; const q = d / R, y = c.h * (1 - q * q), pen = BR + y - b.y; if (pen <= 0) continue; const g = 2 * c.h * q / R * 1.5, l = hyp(g, 1), nx = dx / (d || 1) * g / l, nz = dz / (d || 1) * g / l, ny = 1 / l, vn = b.vx * nx + b.vy * ny + b.vz * nz; b.y += pen; if (vn < 0) { const e = (this.owner ? 1 : 1.4) * -vn; b.vx += nx * e * .6; b.vy += ny * e; b.vz += nz * e * .6; if (vn < -.7) this.ev({ t: 'clod', v: -vn, x: c.x, z: c.z }); } return; }
    if (sp > 4 && b.y < BR + .01) { const w = this.wearGet(b.x, b.z); if (w > .4 && Math.random() < w * sp * h * .55) { b.vy += sp * rnd(.05, .13) * (this.owner ? .4 : 1); b.vx += rnd(-.04, .04) * sp; b.vz += rnd(-.04, .04) * sp; } }
  }
  finish(p, h) {
    const { x, v, o } = p, k = 1 / h, loose = p.stun > 0 || p.dive, mu = (loose ? 5.5 : 0) * h, hw = XW, hl = L / 2;
    for (let i = 0; i < N; i++) {
      const j = i * 3, r = RAD[i]; let g = false; if (x[j + 1] < r) { x[j + 1] = r; g = true; }
      if (x[j] > hw) x[j] = hw; else if (x[j] < -hw) x[j] = -hw;
      const sz = Math.sign(x[j + 2]), az = Math.abs(x[j + 2]); if (az > ZW) x[j + 2] = sz * ZW;
      if (az > hl && az < hl + GD && x[j + 1] < GH && Math.abs(x[j]) < GW + .1) { const oa = Math.abs(o[j + 2]); if (Math.abs(o[j]) >= GW + .02) x[j] = Math.sign(o[j]) * (GW + .1); else if (oa >= hl + GD - .02) x[j + 2] = sz * (hl + GD + .05); else { x[j] = clamp(x[j], -GW + .1, GW - .1); if (az > hl + GD - .25) x[j + 2] = sz * (hl + GD - .25); } }
      let a = (x[j] - o[j]) * k, b = (x[j + 1] - o[j + 1]) * k, c = (x[j + 2] - o[j + 2]) * k;
      if (g && loose) { const s = hyp(a, c); if (s > 0) { const q = Math.max(0, s - mu * 2.2) / s; a *= q; c *= q; } if (b > 0) b = 0; }
      const s = hyp(a, b, c); if (s > 24) { const q = 24 / s; a *= q; b *= q; c *= q; } v[j] = a; v[j + 1] = b; v[j + 2] = c;
    }
  }

  // ---------- ballon ----------
  moveBall(h) {
    const b = this.ball, ev = e => this.ev(e);
    if (b.holder) { const p = b.holder, x = p.x; b.x = (x[HAL * 3] + x[HAR * 3]) / 2; b.y = (x[HAL * 3 + 1] + x[HAR * 3 + 1]) / 2; b.z = (x[HAL * 3 + 2] + x[HAR * 3 + 2]) / 2; b.vx = p.c.vx; b.vy = 0; b.vz = p.c.vz; b.z = clamp(b.z, -L / 2 + .2, L / 2 - .2); return; }
    if (this.state === 'set') return;
    const oz = b.z; if (b.kn > 0 && b.y > .2) { b.kn -= h; const k = 2.6 * Math.min(1, b.kn * 3), a = this.clock * 13 + (b.ka += h * 13); b.vx += Math.sin(a) * k * h * 1.6; b.vy += Math.cos(a * .7) * k * h; } ballForces(b, h); ballGround(b, h, ev); this.bump(h);
    const hw = XW, hl = L / 2, sg = Math.sign(b.z) || 1;
    if (Math.abs(b.x) > hw) { b.x = hw * Math.sign(b.x); if (Math.abs(b.vx) > 2) ev({ t: 'wall', v: Math.abs(b.vx) }); b.vx *= -.62; b.wy *= .5; }
    const az = Math.abs(b.z);
    // poteaux et barre
    for (const s of [-1, 1]) { const dx = b.x - s * GW, dz = az - hl, d = hyp(dx, dz); if (b.y < GH + .06 && d < BR + .06) this.bounceN(dx / d, 0, dz / d * sg, BR + .06 - d); }
    if (Math.abs(b.x) < GW) { const dy = b.y - GH, dz = az - hl, d = hyp(dy, dz); if (d < BR + .06) this.bounceN(0, dy / d, dz / d * sg, BR + .06 - d); }
    if (this.inNet) { if (az < hl + BR) { b.z = sg * (hl + BR); b.vz = sg * Math.abs(b.vz) * .1; } if (az > hl + GD + .7) { b.z = sg * (hl + GD + .7); b.vz *= -.1; } if (Math.abs(b.x) > GW + .6) { b.x = Math.sign(b.x) * (GW + .6); b.vx *= -.1; } if (b.y > GH + .5) { b.y = GH + .5; b.vy = 0; } }
    else if (az > hl - BR) {
      if (Math.abs(b.x) < GW && b.y < GH && Math.abs(oz) <= hl + BR && az > hl + BR) { this.inNet = true; this.goal(sg > 0 ? 0 : 1); }
      if (az > ZW) { b.z = sg * ZW; if (Math.abs(b.vz) > 2) ev({ t: 'wall', v: Math.abs(b.vz) }); b.vz *= -.5; }
    }
    for (const p of this.all) {
      if (p.noBall > 0 || Math.abs(p.c.x - b.x) > 1.5 || Math.abs(p.c.z - b.z) > 1.5) continue;
      const own = this.owner === p && p.ok;
      for (const C of BCAPS) { if (own && C[0] >= HIL || !p.keeper && C[0] >= SHL && C[0] <= ELR) continue; this.ballCap(p, C); if (b.holder) return; }
    }
  }
  bounceN(nx, ny, nz, pen) { const b = this.ball, vn = b.vx * nx + b.vy * ny + b.vz * nz; b.x += nx * pen; b.y += ny * pen; b.z += nz * pen; if (vn < 0) { const q = -1.7 * vn; b.vx += nx * q; b.vy += ny * q; b.vz += nz * q; if (vn < -3) this.ev({ t: 'post', v: -vn }); } }
  ballCap(p, C) {
    const b = this.ball, x = p.x, v = p.v, i = C[0] * 3, j = C[1] * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], l = dx * dx + dy * dy + dz * dz;
    const glove = p.keeper && C[0] >= SHL && C[0] <= ELR, R = C[2] + BR + (glove ? .05 : 0);
    const s = l > 1e-8 ? clamp(((b.x - x[i]) * dx + (b.y - x[i + 1]) * dy + (b.z - x[i + 2]) * dz) / l, 0, 1) : 0;
    let nx = b.x - x[i] - dx * s, ny = b.y - x[i + 1] - dy * s, nz = b.z - x[i + 2] - dz * s; const d = hyp(nx, ny, nz); if (d > R || d < 1e-6) return; nx /= d; ny /= d; nz /= d;
    const rx = b.vx - lerp(v[i], v[j], s), ry = b.vy - lerp(v[i + 1], v[j + 1], s), rz = b.vz - lerp(v[i + 2], v[j + 2], s), vn = rx * nx + ry * ny + rz * nz;
    if (p.keeper && this.state === 'play' && p.stun <= 0 && Math.abs(b.x) < PBX && Math.abs(b.z) > L / 2 - PBZ && (glove || C[0] === NECK)) {
      const sp = b.speed; const gene = p.jump > 0 && this.players.some(q => q.team !== p.team && hyp(q.c.x - p.c.x, q.c.z - p.c.z) < 2); if (gene && Math.random() < .55) { const sz = -Math.sign(b.z), sx = Math.sign(p.c.x || rnd(-1, 1)); p.poing = .35; b.vx = sx * rnd(3, 7); b.vz = sz * rnd(8, 12); b.vy = rnd(3.5, 5.5); b.last = p.team; this.lastTouch = p; p.noBall = .4; this.owner = null; this.ev({ t: 'save', v: 13, p, poing: 1 }); return; }
      if (sp < (p.dive ? 13 : 15) + p.f.ref * 2 + rnd(5)) { this.prend(p); if (p.dive) p.hold = 1.7; else if (b.y < .5) p.ram = .55; this.ev({ t: 'save', v: sp, c: 1, dive: !!p.dive, p }); return; }
      if (vn < -1.5) { const sz = -Math.sign(b.z); this.ev({ t: 'save', v: sp, dive: !!p.dive, p }); this.lastTouch = p; b.last = p.team; b.vx = b.vx * .45 + (p.dive ? Math.sign(b.x - p.c.x) * rnd(1.5, 4) : 0); b.vz = sz * rnd(2.5, 6); b.vy = Math.abs(b.vy) * .3 + rnd(1.5, 4.2); b.x += nx * (R - d); b.z += nz * (R - d); p.noBall = .25; return; }
    }
    if (p.dive && p.dive.sup && vn < 0 && !p.dive.hit) { p.dive.hit = 1; const l = hyp(p.c.vx, p.c.vz) || 1; b.vx = p.c.vx / l * rnd(6, 10) + rnd(-3, 3); b.vz = p.c.vz / l * rnd(6, 10); b.vy = rnd(3, 6); b.last = p.team; this.lastTouch = p; p.noBall = .4; this.owner = null; this.ev({ t: 'save', v: 12, p, dive: 1, sup: 1 }); return; }
    const pen = R - d; b.x += nx * pen; b.y += ny * pen; b.z += nz * pen; if (vn >= 0) return;
    const im = (1 - s) * (1 - s) * IM[C[0]] + s * s * IM[C[1]], J = -(C[0] === HEAD ? 1.55 : C[0] === NECK ? 1.22 : 1.42) * vn / (1 / .43 + im), q = J / .43; b.vx += nx * q; b.vy += ny * q; b.vz += nz * q; b.vx -= (rx - vn * nx) * .12; b.vz -= (rz - vn * nz) * .12;
    const imp = (k, w) => { const a = J * w * IM[k / 3]; v[k] -= nx * a; v[k + 1] -= ny * a; v[k + 2] -= nz * a; }; imp(i, 1 - s); imp(j, s);
    this.lastTouch = p; if (p.team < 2) b.last = p.team; if (p.slide > 0) p.gotBall = true; if (vn < -4) { this.ev({ t: 'touch', v: -vn }); if (this.owner !== p) this.owner = null; }
    if (vn < (C[0] === HEAD ? -13 : -19) && C[0] <= NECK && !p.keeper && p.stun <= 0 && !p.kick) { p.launch(1.1, 'flip', nx * .01 + p.c.vx * .1, nz * .01 + p.c.vz * .1, .2); this.down(p, 'figure', .3); }
  }
  goal(team) {
    if (this.state !== 'play') return;
    if (this.mode === 'match' || team === 0) this.score[team]++;
    this.scorer = team; this.cheer = team; this.state = this.mode === 'match' ? 'goal' : 'reset'; this.st = this.mode === 'match' ? 4.6 : 2.4; this.owner = null; for (const p of this.players) { p.done = 0; p.pull = null; } if (this.mode === 'match') { const g = this.players.find(p => p.keeper && p.team !== team), q = -this.goalZ(team) ? this.goalZ(team) : 0; if (Math.random() < .55) g.vex = { k: 0, t: 0, x: (g.c.x > 0 ? 1 : -1) * GW, z: q }; } this.star = this.lastTouch && this.lastTouch.team === team ? this.lastTouch : this.players.find(p => p.team === team && !p.keeper);
    this.ev({ t: 'goal', team, by: this.lastTouch && this.lastTouch.team === team ? this.lastTouch : null });
  }

  // ---------- sorties, fautes et coups de pied arretes ----------
  outs() {
    const b = this.ball; if (b.holder || this.inNet || this.state !== 'play') return; const s = Math.sign(b.z) || 1, sx = Math.sign(b.x) || 1, last = b.last ?? 0; let k = null;
    if (Math.abs(b.x) > W / 2 + BR) k = { type: 'throw', team: 1 - last, x: sx * (W / 2 + .12), z: clamp(b.z, -L / 2 + 1.5, L / 2 - 1.5) };
    else if (Math.abs(b.z) > L / 2 + BR) { const att = s > 0 ? 0 : 1; k = last === att ? { type: 'goalkick', team: 1 - att, x: 0, z: s * (L / 2 - 2.2) } : { type: 'corner', team: att, x: sx * (W / 2 - .35), z: s * (L / 2 - .35) }; }
    if (!k) return; if (this.mode !== 'match') { this.state = 'reset'; this.st = .7; return; }
    this.set = k; this.state = 'out'; this.st = .6; this.owner = null; this.ev({ t: 'out', type: k.type, team: k.team });
  }
  callFoul(p, q, mild) { // p a ete fauche par q sans que le ballon soit joue : l'arbitre ne siffle que les plus grosses
    if (this.state !== 'play' || this.mode !== 'match' || q.ref || p.ref) return; { const back = Math.cos(angDiff(Math.atan2(q.c.vx, q.c.vz), p.h)) > .5, sv = mild ? .05 : .07 + (back ? .1 : 0) + (p.hn ? .07 : 0); if (this.clock < (this.nf || 0) || Math.random() > sv) { this.ev({ t: 'laisse', p, q }); return; } this.nf = this.clock + 45; } const g = this.goalZ(p.team), c = p.c, pen = Math.abs(c.x) < PBX && Math.abs(c.z - g) < PBZ && Math.abs(c.z) < L / 2 + .3;
    this.set = { type: pen ? 'pen' : 'free', team: p.team, x: pen ? 0 : clamp(c.x, -W / 2 + .6, W / 2 - .6), z: pen ? g - Math.sign(g) * PS : clamp(c.z, -L / 2 + 1, L / 2 - 1), by: q }; this.state = 'foul'; this.st = 3.3; if (p.stun > 0 && !p.hn) p.hn = this.wound(p); this.owner = null; if (this.ref) { this.foul = { by: q, t: 1.6 }; this.ref.puff = 0; } this.ev({ t: 'foul', pen, team: p.team, p, q });
  }
  setup() {
    const k = this.set, b = this.ball, T = k.team, s = T ? -1 : 1, g = this.goalZ(T), mates = this.players.filter(p => p.team === T && !p.keeper), foes = this.players.filter(p => p.team !== T && !p.keeper), gk = this.players.find(p => p.team === T && p.keeper), gf = this.players.find(p => p.team !== T && p.keeper); this.inNet = false;
    for (const p of this.players) { p.wall = false; p.queue = null; p.kick = null; p.skill = null; } b.set(k.x, BR, k.z); b.last = T;
    if (k.type === 'goalkick') { gk.place(k.x, k.z, s > 0 ? 0 : Math.PI); b.holder = gk; gk.hold = 1; this.owner = gk; this.lastTeam = T; this.state = 'play'; this.set = null; for (const p of foes) if (Math.abs(p.c.z - k.z) < 9) p.place(p.c.x, k.z + s * rnd(10, 13), s > 0 ? Math.PI : 0); this.ev({ t: 'setup', type: 'goalkick', team: T }); return; }
    const me = this.humans.filter(q => q.human && q.team === T && (!q.keeper || this.fifa)).sort((a, c) => hyp(a.c.x - k.x, a.c.z - k.z) - hyp(c.c.x - k.x, c.c.z - k.z))[0], tk = this.taker = me && !(this.fifa && this.lone(me)) ? me : mates.slice().sort((a, c) => hyp(a.c.x - k.x, a.c.z - k.z) - hyp(c.c.x - k.x, c.c.z - k.z))[0], fo = me && me !== tk && this.swap(me, tk), others = mates.filter(p => p !== tk), look = (p, x, z) => p.place(x, z, Math.atan2(k.x - x, k.z - z)); k.dist = hyp(k.x, g - k.z);
    if (k.type === 'throw') {
      const sx = Math.sign(k.x); k.face = Math.atan2(-sx, s * .55); tk.place(k.x + sx * .22, k.z, k.face); tk.thr = { t: -1, k: null }; b.holder = tk;
others.forEach((p, i) => look(p, k.x - sx * [5, 9, 4, 15, 22][i % 5] + rnd(-1, 1), clamp(k.z + s * [6, 1, -5, 12, -10][i % 5] + rnd(-1, 1), -L / 2 + 2, L / 2 - 2))); foes.forEach((p, i) => { const m = others[i % others.length]; look(p, i < others.length ? m.c.x - sx * .5 : k.x - sx * 11, i < others.length ? m.c.z + s * 2 : k.z + s * 5); });
    } else {
      const ux = -k.x, uz = g - k.z, d = hyp(ux, uz) || 1; let fx = ux / d, fz = uz / d; if (k.type === 'corner') { const q = hyp(-k.x, g - s * 5 - k.z); fx = -k.x / q; fz = (g - s * 5 - k.z) / q; } k.face = Math.atan2(fx, fz); tk.place(k.x - fx * .72 + fz * .1, k.z - fz * .72 - fx * .1, k.face);
      if (k.type === 'pen') { [...others, ...foes].forEach((p, i, l) => look(p, (i - (l.length - 1) / 2) * 2.2 + rnd(-.4, .4), g - s * (PBZ + rnd(.8, 2.4)))); }
      else if (k.type === 'corner') { const sx = Math.sign(k.x); const A = others.slice().sort((a, b) => a.idx - b.idx); [[-sx * 2.2, 4.6], [sx * 1.4, 5.6], [-sx * .4, 8.4], [sx * 3, 17], [-sx * 5, 30]].forEach(([x, z], i) => A[i] && look(A[i], x, g - s * z)); foes.forEach((p, i) => look(p, [-sx * 1.6, sx * 1.9, sx * .2, -sx * .4, sx * 3][i % 5], g - s * [3.4, 4.8, 6.6, 2, 19][i % 5])); }
      else {
        const n = k.dist < 15 ? 4 : k.dist < 26 ? 3 : 0; foes.forEach((p, i) => { if (i < n) { const o = (i - (n - 1) / 2) * .62; look(p, k.x + fx * 5 + fz * o, k.z + fz * 5 - fx * o); p.wall = true; p.duck = 0; } else if (hyp(p.c.x - k.x, p.c.z - k.z) < 5 || p.stun > 0 || p.up > 0) look(p, k.x + fx * 6.5 + fz * (3 + i), k.z + fz * 6.5 - fx * (3 + i)); });
        others.forEach((p, i) => { const q = [[7, 8], [9, -9], [1, 5], [-9, 8], [-11, -7]][i % 5]; look(p, clamp(k.x + fx * q[0] + fz * q[1], -W / 2 + 2, W / 2 - 2), clamp(k.z + fz * q[0] - fx * q[1], -L / 2 + 3, L / 2 - 3)); });
      }
    }
    const sz = -s * (L / 2 - .7); if (gk.stun > 0 || gk.dive || gk.up > 0 || Math.abs(gk.c.z - sz) > 6) gk.place(0, sz, s > 0 ? 0 : Math.PI); gf.place(0, g - s * .35, s > 0 ? Math.PI : 0);
    if (this.ref && this.ref.stun <= 0) { this.ref.place(clamp(k.x - Math.sign(k.x || 1) * 3.2, -W / 2, W / 2), clamp(k.z - s * 3.4, -L / 2, L / 2), 0); this.ref.card = 0; this.foul = null; }
    this.owner = tk; this.lastTeam = T; this.state = 'set'; k.t = 0; k.ai = rnd(.5, 1); this.ev({ t: 'setup', type: k.type, team: T, me: tk.human, p: tk, face: k.face });
  }
  begin(k) { // le coup de pied arrete est joue
    const S = this.set; this.state = 'play'; this.taker = null; this.set = null; for (const p of this.players) { if (p.wall) { if (k.kind === 'shot' && Math.random() < .4 && p.ok) { p.duck = Math.random() < .5 ? 1 : -1; p.wallT = .55; continue; } p.wall = false; if (k.kind === 'shot' && p.ok) { p.jump = .55; p.air = .5; for (let i = 0; i < N; i++) p.v[i * 3 + 1] += rnd(2.6, 3.4); } } }
    if (S && S.type === 'pen' && k.kind === 'shot') { const gf = this.players.find(p => p.keeper && p.team !== S.team), lv = gf.team ? this.level : LEVELS.normal, real = Math.sign(k.tx - gf.c.x) || 1, q = Math.random(), sx = q < .52 ? real : q < .9 ? -real : 0; gf.h = gf.team ? Math.PI : 0; if (gf.human) { if (gf.pre && this.clock - gf.pre.t < .9) { const u = gf.pre; this.vole(gf, u.x || .01, 0, Math.abs(u.x) > .25 ? 2.2 : .6, u.z * (gf.team ? -1 : 1) < -.3 ? .4 : 1.1, .42); this.ev({ t: 'dive', p: gf }); } gf.pre = null; } else if (sx) { const sd = sx * Math.cos(gf.h) > 0 ? 1 : -1; const k2 = ['envol', 'ras', 'claquette'][rnd(3) | 0]; gf.dive = { t: 0, s: sd, k: k2, ang: k2 === 'ras' ? 1.5 : rnd(1.05, 1.4) }; for (let i = 0; i < N; i++) { gf.v[i * 3] += sx * rnd(.85, 1.1) * lv.dive; gf.v[i * 3 + 1] += 2.5; } this.ev({ t: 'dive' }); } }
  }
  takerAI(p, dt) {
    const k = this.set, i = p.inp; k.t += dt; p.noBall = .1; p.face = k.face; if (p.human && hyp(i.x, i.z) > .25) p.face = Math.atan2(i.x, i.z); if (p.kick || p.queue || p.thr && p.thr.k || (p.human ? k.t < 12 : (k.ai -= dt) > 0)) return;
    const g = this.goalZ(p.team), ms = this.players.filter(q => q.team === p.team && q !== p && !q.keeper && q.stun <= 0), open = q => { let o = 9; for (const r of this.players) if (r.team !== p.team) o = Math.min(o, hyp(r.c.x - q.c.x, r.c.z - q.c.z)); return o + Math.random() * 2; }, m = ms.sort((a, c) => open(c) - open(a))[0];
    const e = (p.team ? this.level : LEVELS.normal).err, shot = () => { const sd = Math.random() < .5 ? -1 : 1; return { pow: .75, tx: sd * (GW - .55) + rnd(-e, e) * .6, ty: rnd(.4, 1.8) + (k.type === 'free' ? .2 : 0), tz: g, speed: k.type === 'pen' ? rnd(19, 23) : rnd(20, 24), spin: k.type === 'pen' ? 0 : sd * rnd(0, 45), kind: 'shot' }; };
    if (k.type === 'throw') { if (m) this.throwTo(p, m.c.x + m.c.vx * .5, m.c.z + m.c.vz * .5, m); else this.throwTo(p, p.c.x - Math.sign(p.c.x) * 8, p.c.z); }
    else { const f = k.type === 'pen' || k.type === 'free' && k.dist < 21 || !m ? shot() : this.passTo(p, m, k.type === 'corner' || Math.random() < .4); p.queue = { t: .5, f: () => f }; }
  }
  throwTo(p, x, z, to, far) { if (!p.thr || p.thr.k) return; p.thr.k = { x, z, to, far }; p.thr.t = 0; p.face = p.h = Math.atan2(x - p.c.x, z - p.c.z); }
  throwing(p, dt) {
    const T = p.thr, b = this.ball; if (!T.k) return; T.t += dt;
    if (T.t >= .4 && b.holder === p) { b.holder = null; b.x = p.c.x + Math.sin(p.h) * .35; b.z = p.c.z + Math.cos(p.h) * .35; b.y = 2; const d = hyp(T.k.x - b.x, T.k.z - b.z), v = solveShot(b, T.k.x, .5, T.k.z, clamp(6.5 + d * .62, 8, 17), 0); b.vx = v.vx; b.vy = v.vy; b.vz = v.vz; b.px = b.x; b.py = b.y; b.pz = b.z; b.wx = v.vz * 3; b.wz = -v.vx * 3; b.last = p.team; this.owner = null; this.lastTouch = p; p.noBall = .6; p.touch = .8; p.run = 1.5; this.receiver = T.k.to || null; this.recT = this.clock; this.follow(p, T.k.to); p.floppy = .9; p.flT = 0; for (const i of [HAL, HAR, ELL, ELR]) { p.v[i * 3] += Math.sin(p.h) * 7 + rnd(-2, 2); p.v[i * 3 + 1] += rnd(-1, 2); p.v[i * 3 + 2] += Math.cos(p.h) * 7 + rnd(-2, 2); } this.begin({ kind: 'throw' }); this.ev({ t: 'throw', p }); }
    if (T.t > .8) p.thr = null;
  }
  // ---------- gestes techniques ----------
  // le pouce choisit : devant, cote ou arriere ; appui long pour les gestes fous
  skill(p, x, z, long) {
    const s = Math.sin(p.h), c = Math.cos(p.h), l = hyp(x, z), lx = l > .25 ? (x * c - z * s) / l : 0, lz = l > .25 ? (x * s + z * c) / l : 1, d = Math.abs(lx) > .2 ? Math.sign(lx) : Math.random() < .5 ? 1 : -1, v = hyp(p.c.vx, p.c.vz); let f = 9; for (const q of this.players) if (q.team !== p.team && q.stun <= 0) { const dx = q.c.x - p.c.x, dz = q.c.z - p.c.z, w = dx * s + dz * c; if (w > 0) f = Math.min(f, hyp(dx, dz)); }
    const k = long ? (l < .25 ? 'feinte' : lz > .4 ? (f < 3.5 ? 'sombrero' : 'arc') : lz < -.4 ? 'feinte' : 'corps') : lz < -.35 ? (v > 5.5 ? 'roulette' : 'rateau') : lz < .2 ? (Math.abs(lx) > .85 ? 'croqueta' : 'crochet') : Math.abs(lx) > .38 ? 'elastico' : f < 2.3 && v > 4 ? 'pont' : 'passement'; return this.trick(p, k, d);
  }
  trick(p, kind, d) {
    if (!p.ok || p.kick || p.skill || p.skCd > 0 || this.owner !== p || this.state !== 'play' || this.ball.y > .6) return false; const K = TRICKS[kind], s = Math.sin(p.h), c = Math.cos(p.h); p.skill = { kind, t: 0, dur: K.dur, h: p.h, d, sp: clamp(hyp(p.c.vx, p.c.vz), 2.4, 6) }; p.skCd = .9; p.queue = null; p.turn = null;
    for (const q of this.players) if (q.team !== p.team && !q.human && !q.keeper && q.ok && hyp(q.c.x - p.c.x, q.c.z - p.c.z) < 3.8) { const hard = q.team ? this.level.steal : .6; if (Math.random() < K.foo + hard * .45 + .25 * p.f.dri + (q.bite > 0 ? .25 : 0)) this.bait(q, p, (K.side || 0) * d || (Math.random() < .5 ? -1 : 1), K.dur); }
    this.ev({ t: 'skill', kind, p }); return true;
  }
  // q s'est fait avoir : il tacle dans le vide, glisse, se prend les pieds dans le gazon ou part du mauvais cote
  bait(q, p, d, dur = .5) {
    const s = Math.sin(p.h), c = Math.cos(p.h), r = Math.random(), dx = p.c.x - q.c.x, dz = p.c.z - q.c.z, l = hyp(dx, dz) || 1; q.bite = 0; q.biteT = this.clock + rnd(1.4, 2.4); q.gh = p; q.ghT = this.clock + 1.1; q.noBall = Math.max(q.noBall, dur + .25); q.touch = Math.max(q.touch, dur + .3); p.baits = (p.baits || 0) + 1;
    if (r < .42 && q.slideCd <= 0) { const tx = dx / l + c * d * .75, tz = dz / l - s * d * .75; this.startSlide(q, tx, tz); this.ev({ t: 'bait', k: 'tacle', p: q, by: p }); }
    else if (r < .58) { q.launch(.95, 'spin', c * d, -s * d, .1); this.down(q, 'cheville', .3); }
    else if (r < .74) { q.launch(.85, 'flip', q.c.vx - dx / l * 2, q.c.vz - dz / l * 2, .14); this.down(q, 'glisse', .3); }
    else { q.fool = dur + .45; q.fd = d * (Math.cos(angDiff(q.h, p.h)) > 0 ? 1 : -1); this.ev({ t: 'bait', k: 'pas', p: q, by: p }); }
  }
  skilling(p, dt) {
    const k = p.skill, K = TRICKS[k.kind], b = this.ball, w = p.want; k.t += dt; const u = clamp(k.t / k.dur, 0, 1), un = clamp((k.t + dt) / k.dur, 0, 1), fx = Math.sin(k.h), fz = Math.cos(k.h), rx = fz * k.d, rz = -fx * k.d, [mv, ml] = track(K.move, u); w.vx = fx * k.sp * mv + rx * ml; w.vz = fz * k.sp * mv + rz * ml; p.h = k.h + k.d * track(K.turn || [[0, 0], [1, 0]], u)[0];
    if (!k.free) { const [bx, bz, by = 0] = track(K.ball, un), tx = p.c.x + p.c.vx * dt + fx * bz + rx * bx, tz = p.c.z + p.c.vz * dt + fz * bz + rz * bx, q = .05; b.vx = p.c.vx + clamp((tx - p.c.vx * dt - b.x) / q, -13, 13); b.vz = p.c.vz + clamp((tz - p.c.vz * dt - b.z) / q, -13, 13); if (K.lift) { b.vy = clamp((BR + by - b.y) / q, -6, 7) + 9.81 / 60; } else if (b.y > BR + .02) b.vy = Math.min(b.vy, 0); b.wy = 0; this.owner = p; b.last = p.team; this.lastTouch = p; p.touch = .08; }
    if (K.out && !k.free && u >= K.out[0]) { k.free = 1; const [, vf, vs, vu] = K.out, h = k.h + k.d * track(K.turn || [[0, 0], [1, 0]], 1)[0], sn = Math.sin(h), cs = Math.cos(h), g = 1 + gs() * .08; b.vx = p.c.vx * .6 + sn * vf * g + cs * k.d * vs; b.vz = p.c.vz * .6 + cs * vf * g - sn * k.d * vs; b.vy = vu; b.wx = cs * vf * 2; b.wz = -sn * vf * 2; p.touch = .16; this.ev({ t: 'tap', v: 6 }); }
    if (u >= 1) { p.h = k.h + k.d * track(K.turn || [[0, 0], [1, 0]], 1)[0]; p.skill = null; p.touch = Math.max(p.touch, k.free ? .12 : 0); const l = hyp(p.inp.x, p.inp.z); if (p.human && l > .3 && !K.turn) p.h = Math.atan2(p.inp.x, p.inp.z); }
  }
  // ---------- controle du ballon ----------
  possession(dt) {
    const b = this.ball; if (b.holder) { this.free = 0; return; } this.free = this.owner ? 0 : (this.free || 0) + dt; const stuck = this.free > 2.5; let best = null, bd = 9;
    for (const p of this.players) {
      if (p.touch > 0 || !p.ok || p.kick || p.skill || p.air > 0 || this.owner && this.owner.skill && this.owner !== p || p.noBall > 0 || b.y > (stuck ? 2.4 : .62)) continue;
      const fx = Math.sin(p.h), fz = Math.cos(p.h), d = hyp(b.x - p.c.x - fx * .22, b.z - p.c.z - fz * .22), rs = hyp(b.vx - p.c.vx, b.vz - p.c.vz);
      let r = p === this.owner ? .74 : .66; if (rs > 15) r = .42; else if (rs > 8 && p !== this.receiver && p.team !== this.lastTeam) r = .46; if (this.receiver && this.receiver !== p && this.receiver.team === p.team && !p.human && this.clock - this.recT < 2.4 && b.speed > 2.5 && this.receiver.stun <= 0) continue; if (this.clock - (this.kt0 || -9) < .24 && p.team !== this.lastTeam) continue; if (stuck) r = 1.3; if (p.human) r += .08;
      if (d > r) continue;
      const o = this.owner; if (o && o !== p && o.team !== p.team && o.ok) { const od = hyp(b.x - o.c.x, b.z - o.c.z); if (d > od - .02 && od < 1.2) continue; if (p.stealT === undefined || this.clock - p.stealT > 1.2) { p.stealT = this.clock; p.sd = (p.team ? this.level.steal : .4) * rnd(.6, 1.3) * clamp(1 + .55 * o.f.dri - .4 * p.f.tac, .35, 2); } if (!p.human && this.clock - p.stealT < p.sd) continue; }
      if (o && o !== p && o.team === p.team && o.ok && hyp(b.x - o.c.x, b.z - o.c.z) < 1.3) continue;
      if (d < bd) { bd = d; best = p; }
    }
    if (best && !(this.owner && this.owner.skill)) this.dribble(best);
    const o = this.owner; if (o && (hyp(b.x - o.c.x, b.z - o.c.z) > 3 || o.stun > 0)) this.owner = null;
  }
  dribble(p) { // une touche de balle : une vraie poussee du pied, puis le ballon vit sa vie
    const b = this.ball, w = p.iv ? { vx: p.iv[0], vz: p.iv[1] } : p.want, sp = hyp(w.vx, w.vz), prev = this.owner, rs = hyp(b.vx - p.c.vx, b.vz - p.c.vz), fresh = prev !== p;
    if (fresh) { if (prev && prev.team !== p.team) { prev.touch = .55; this.ev({ t: 'steal', p }); } this.owner = p; this.ev({ t: 'ctl', p, v: rs }); p.stealT = undefined; p.next = Math.max(p.next, rnd(.35, 1)); }
    this.lastTeam = b.last = p.team; this.lastTouch = p; const tech = clamp(.55 + .45 * p.f.dri, .1, 1.1), tired = 1 - p.stam;
    const ux = sp > .4 ? w.vx / sp : Math.sin(p.h), uz = sp > .4 ? w.vz / sp : Math.cos(p.h), cs = hyp(p.c.vx, p.c.vz), spr = cs > 5.6 && sp > 5.6, ah = .4 + Math.min(sp, cs + 1) * .07 + (spr ? .42 : 0), tau = spr ? .42 : .28, sl = 1 - .12 * env.wet;
    let vx = w.vx * .4 + p.c.vx * .6 + (p.c.x + ux * ah - b.x) / tau, vz = w.vz * .4 + p.c.vz * .6 + (p.c.z + uz * ah - b.z) / tau; const e = (.12 + cs * .085) * (1.25 - tech) * (1 + tired) + env.wet * .25; vx += gs() * e; vz += gs() * e;
    let dx = vx - b.vx, dz = vz - b.vz; const dv = hyp(dx, dz); if (dv < .6 && !fresh) { p.touch = .05; return; }
    let grip = 1; if (fresh && rs > 4.5) { grip = clamp(1.12 - (rs - 4.5) * .045 * (1.35 - tech * .6) - tired * .12 + gs() * .1, .3, 1); if (grip < .72) { b.vy += rnd(.6, 2) * (1 - grip) * 1.6; this.ev({ t: 'loose', p }); } } else { const lim = 6.2 + 2.6 * tech; grip = Math.min(1, lim / dv); }
    b.vx += dx * grip * sl; b.vz += dz * grip * sl; if (b.vy > 0 && grip > .7) b.vy *= .25; if (cs > 4 && Math.random() < .25) b.vy += rnd(.2, .7); b.wy *= .3; p.touch = spr ? .34 : cs > 3 ? .24 : .16;
    const lx = (b.x - p.c.x) * Math.cos(p.h) - (b.z - p.c.z) * Math.sin(p.h); p.rs = Math.abs(lx) > .1 ? Math.sign(lx) : p.ph < .5 ? -1 : 1; p.tc = clamp(angDiff(Math.atan2(ux, uz), Math.atan2(p.c.vx, p.c.vz)) * (cs > 1 ? 1 : 0), -1, 1); p.reach = .2; if (p.human && cs > 3 && Math.abs(p.tc) > .75) for (const q of this.players) if (q.team !== p.team && !q.human && !q.keeper && q.ok && (q.bite > 0 || q.slide > 0) && hyp(q.c.x - p.c.x, q.c.z - p.c.z) < 2.4 && Math.random() < .6) this.bait(q, p, p.tc > 0 ? -1 : 1); if (dv > 1.6) this.ev({ t: 'tap', v: dv });
  }
  // controle en l'air, oriente : poitrine, cuisse ou pied selon la hauteur
  aerial(dt) {
    const b = this.ball; for (const p of this.players) if (p.trap) { p.trap.t += dt; if (p.trap.t > p.trap.dur || !p.ok || p.trap.pre && p.trap.t >= 0) p.trap = null; }
    if (b.holder || this.owner && hyp(this.owner.c.x - b.x, this.owner.c.z - b.z) < .6 || b.y < .5 && !this.path[2]) return; let best = null, bd = .64;
    for (const p of this.players) {
      if (p.keeper || !p.ok || p.kick || p.skill || p.air > 0 || p.noBall > 0 || p.touch > 0 || p.queue && b.y > .5 || this.owner === p) continue; const top = p.human ? 1.52 : 1.28, d = hyp(b.x - p.c.x, b.z - p.c.z);
      if (b.y > .5 && b.y < top && d < bd && b.vy < 2.5) { bd = d; best = p; } else if (!p.trap && b.y > .3) { const q = this.path[2]; if (q && q[1] > .5 && q[1] < top && hyp(q[0] - p.c.x - p.c.vx * .2, q[2] - p.c.z - p.c.vz * .2) < .5) p.trap = { k: q[1] > 1.1 ? 'poitrine' : q[1] > .74 ? 'cuisse' : 'pied', t: -.22, dur: .45, s: Math.random() < .5 ? 1 : -1, pre: 1 }; }
    } if (!best) return;
    const p = best, c = p.c, rs = hyp(b.vx - c.vx, b.vy, b.vz - c.vz), kind = b.y > 1.1 ? 'poitrine' : b.y > .74 ? 'cuisse' : 'pied'; let near = 9, f = null; for (const q of this.players) if (q.team !== p.team && q.stun <= 0) { const d = hyp(q.c.x - c.x, q.c.z - c.z); if (d < near) { near = d; f = q; } }
    let x = p.inp.x, z = p.inp.z; if (!p.human) { const s = Math.sign(this.goalZ(p.team)); x = f && near < 3 ? (c.x > f.c.x ? 1 : -1) * .8 : rnd(-.3, .3); z = s * .7; } const l = hyp(x, z), go = l > .25; if (go) { x /= l; z /= l; } else x = z = 0;
    const q = clamp(1.08 - Math.max(0, rs - 6) * .055 - (1 - p.stam) * .28 - (near < 1.3 ? .16 : 0) + p.f.dri * .2 + gs() * .16, 0, 1), good = q > .38, rx = b.vx - c.vx, rz = b.vz - c.vz;
    if (good) { const out = go ? 2.5 + hyp(c.vx, c.vz) * .22 : .5, e = (1 - q) * 1.5; b.vx = c.vx * .75 + x * out + gs() * e; b.vz = c.vz * .75 + z * out + gs() * e; b.vy = { poitrine: .5, cuisse: 1.1, pied: .3 }[kind]; b.wx = b.wz = b.wy = 0; this.owner = p; this.lastTeam = p.team; p.next = Math.max(p.next, .3); if (go) { p.turn = { h: Math.atan2(x, z), t: .35 }; for (const r of this.players) if (r.team !== p.team && !r.human && !r.keeper && hyp(r.c.x - c.x, r.c.z - c.z) < 2.3 && Math.random() < .3 + .5 * q) { r.fool = .4; r.fd = Math.random() < .5 ? 1 : -1; } } }
    else { b.vx = c.vx - rx * .28 + gs() * 2.4; b.vz = c.vz - rz * .28 + gs() * 2.4; b.vy = Math.abs(b.vy) * .25 + rnd(1, 2.6); }
    b.last = p.team; this.lastTouch = p; p.touch = good ? .3 : .45; this.receiver = null; const lx = (b.x - c.x) * Math.cos(p.h) - (b.z - c.z) * Math.sin(p.h); p.trap = { k: kind, t: 0, dur: .46, s: lx >= 0 ? 1 : -1 }; this.ev({ t: 'trap', kind, good, go, p, v: rs });
  }
  // ---------- tirage de maillot ----------
  grab(p) { const o = this.owner; if (!o || o.team === p.team || o.keeper || !p.ok || this.state !== 'play' || p.pull || p.pullCd > 0) return false; const dx = o.c.x - p.c.x, dz = o.c.z - p.c.z, d = hyp(dx, dz); if (d > 1.35 || d < .2 || (dx * Math.sin(o.h) + dz * Math.cos(o.h)) / d < .2) return false; const r = Math.random(), k = r < .42 ? 0 : r < .76 ? 1 : 2; p.pull = { q: o, t: 0, k, max: p.human ? 1.8 : rnd(.7, 1.5) }; o.pk = k; this.ev({ t: 'pull', p, q: o }); return true; }
  pulls(dt) {
    for (const p of this.players) {
      if (p.pulled > 0) p.pulled -= dt; const k = p.pull; if (!k) continue; k.t += dt; const q = k.q, dx = q.c.x - p.c.x, dz = q.c.z - p.c.z, d = hyp(dx, dz) || 1;
      if (d > 1.75 || !p.ok || q.stun > 0 || k.t > k.max || this.state !== 'play') { p.pull = null; p.pullCd = 2.5; if (k.k === 2 && k.t > .3 && p.ok) { p.up = .7; p.m = .6; p.dirt = Math.min(1, p.dirt + .15); } if (k.t > .35 && this.state === 'play' && this.mode === 'match' && k.t > .6) this.callFoul(q, p, 1); else if (k.t > .35) this.ev({ t: 'nofoul', p }); continue; }
      q.pulled = .15; if (k.k === 2 && k.t > .3) { p.want.vx = q.c.vx * .95; p.want.vz = q.c.vz * .95; if (Math.random() < 14 * dt) this.ev({ t: 'dirt', x: p.c.x, z: p.c.z, n: 2, vx: -q.c.vx * .2, vz: -q.c.vz * .2 }); this.wearAt(p.c.x, p.c.z, .2, .08); } q.unb = Math.max(q.unb, .55); const f = 5.5 * (1 + .25 * p.f.phy - .25 * q.f.phy) * dt * Math.min(1, k.t * 5); for (const i of [NECK, SHL, SHR]) { q.v[i * 3] -= dx / d * f * 2.4; q.v[i * 3 + 2] -= dz / d * f * 2.4; } if (!k.torn && k.t > .5 && Math.random() < 1.1 * dt) { k.torn = 1; q.torn = Math.min(1, q.torn + .5); this.ev({ t: 'tear', p: q, by: p }); if (Math.random() < .5) { p.pull = null; p.pullCd = 3; p.launch(.9, 'flip', -dx, -dz, .12); this.down(p, 'maillot', .4); } }
    }
  }
  startKick(p, k) { // k : pow, tx, ty, tz, speed, spin, kind
    if (!p.ok || p.kick) return false; const b = this.ball, dx = b.x - p.c.x, dz = b.z - p.c.z, s = Math.sin(p.h), c = Math.cos(p.h), lx = dx * c - dz * s;
    p.kick = { t: 0, wind: k.kind === 'shot' ? .2 : k.cross ? .2 : .14, fol: k.kind === 'shot' ? .46 : k.cross ? .46 : .34, side: Math.abs(lx) > .07 ? Math.sign(lx) : k.tx !== undefined && (k.tx - p.c.x) * c - (k.tz - p.c.z) * s > 0 ? -1 : 1, clip: (() => { const a = Math.abs(angDiff(Math.atan2(k.tx - p.c.x, k.tz - p.c.z), p.h)); return a > 2.1 && k.kind !== 'shot' ? 'talon' : k.cross ? 'centre' : k.kind === 'shot' ? 'tir' : k.ground ? 'passe' : 'centre'; })(), pow: 0, ...k, trap: 0, bx: clamp(lx, -.4, .4), by: clamp(b.y, .1, 1), bz: clamp(dx * s + dz * c, .2, .75), done: false }; p.queue = null;
    p.trap = null; if (b.y > 1.15) { p.kick.head = true; if (p.air > 0) return true; p.jump = .4; p.air = .4; for (let i = 0; i < N; i++) p.v[i * 3 + 1] += 3.2; } return true;
  }
  strike(p) {
    const b = this.ball, k = p.kick; k.done = true; const d = hyp(b.x - p.c.x, b.z - p.c.z); if (b.holder || d > 1.2 || b.y > 2.3) { if (this.state === 'play' && k.kind === 'shot' && !b.holder) this.ev({ t: 'miss', p }); return; }
    const o = this.owner; if (o && o !== p && o.ok && o.team !== p.team && hyp(b.x - o.c.x, b.z - o.c.z) < d - .25) return;
    if (k.to && !k.cross && !k.head && this.state === 'play') { const n = this.passTo(p, k.to, !k.ground); k.tx = n.tx; k.ty = n.ty; k.tz = n.tz; k.speed = n.speed; } // derniere mise au point sur le receveur
    { const g = this.players.find(q => q.keeper && q.team !== p.team); if (this.state === 'play' && k.kind === 'shot' && g && g.stun <= 0 && hyp(g.c.x - b.x, g.c.z - b.z) < .95 && Math.random() < .3) { g.launch(1, 'flip', Math.sin(p.h), Math.cos(p.h), .2); g.hn = 'visage'; this.down(g, 'semelle', .5, p); } }
    // equilibre au moment de la frappe : adversaire au contact, maillot tire, course, angle, ballon qui saute, fatigue
    const shot = k.kind === 'shot', F = shot ? p.f.tir : p.f.pas, dist = hyp(k.tx - b.x, k.tz - b.z), still = this.state === 'set'; let foe = 9; for (const q of this.players) if (q.team !== p.team && q.stun <= 0) foe = Math.min(foe, hyp(q.c.x - p.c.x, q.c.z - p.c.z));
    const cs = hyp(p.c.vx, p.c.vz), a = Math.abs(angDiff(Math.atan2(k.tx - b.x, k.tz - b.z), p.h)), u = still ? 0 : clamp(clamp(1.25 - foe, 0, .8) * .5 + (p.pulled > 0 ? .5 : 0) + p.unb * .4 + Math.max(0, cs - 5.5) * .09 + (k.clip === 'talon' ? .12 : Math.max(0, a - .7) * .22) + clamp(Math.abs(b.vy) - 1.2, 0, 3) * .06 + (b.y > .35 && !k.head ? .12 : 0) + (1 - p.stam) * .34 - .22 * p.f.phy - .05, 0, 1.2);
    let sg = (shot ? .2 + u * .95 : .006 * dist + u * u * .05 * dist) * clamp(1 - .55 * F, .35, 1.8) * (shot ? clamp(dist / 13, .5, 1.6) : 1) * (p.human ? 1 : .55), tx = k.tx + gs() * sg, ty = k.ty + (k.ground ? 0 : Math.abs(gs()) * sg * .55 - sg * .1), tz = k.tz + (shot ? 0 : gs() * sg), sp0 = k.speed * (k.head ? .72 : 1) * (shot ? 1 + .1 * F : 1) * (1 - .12 * (1 - p.stam)) * (1 - u * rnd(.22)), spin = k.spin || 0, bad = null;
    if (!still && shot && Math.random() < u * u * .55) { bad = ['ciel', 'tranche', 'ratee'][rnd(3) | 0]; if (bad === 'ciel') ty += rnd(1.8, 4.5); else if (bad === 'tranche') { const q = Math.random() < .5 ? -1 : 1; spin = q * rnd(50, 95); tx += q * rnd(1.5, 4); } else { sp0 *= rnd(.4, .58); ty = .1; } k.bad = Math.random() < .5 ? 1 : -1; if (!p.shoe && !k.head && Math.random() < .45) { p.shoe = k.side > 0 ? 1 : 2; p.shoeT = 14; this.ev({ t: 'shoe', p, x: b.x, y: .5, z: b.z, vx: (tx - b.x) / dist * 6 + p.c.vx, vz: (tz - b.z) / dist * 6 + p.c.vz }); } this.ev({ t: 'mishit', kind: bad, p }); }
    b.kn = shot && Math.abs(spin) < 14 && sp0 > 17 ? 1.1 : 0; b.ka = rnd(6); const bk = k.ground ? 0 : shot ? 7 : k.cross ? 14 : 22, r = solveShot(b, tx, ty, tz, sp0, spin, bk), rv = hyp(r.vx, r.vz) || 1; k.spin = spin; b.vx = r.vx; b.vy = r.vy; b.vz = r.vz; b.wx = k.ground ? r.vz / BR * .85 : -r.vz / rv * bk; b.wz = k.ground ? -r.vx / BR * .85 : r.vx / rv * bk; b.wy = k.spin || 0; if (k.ground) b.vy = Math.min(b.vy, .6);
    this.kt0 = this.clock; p.noBall = .35; p.touch = .5; this.owner = null; this.lastTouch = p; this.lastTeam = b.last = p.team; if (this.state === 'set') this.begin(k); this.shot = k.kind === 'shot' ? this.clock : this.shot; this.receiver = k.to || null; this.recT = this.clock; if (b.y < .4) { this.wearAt(b.x, b.z, .22, k.kind === 'shot' ? .6 : .2); if (k.kind === 'shot') { this.ev({ t: 'dirt', x: b.x, z: b.z, n: 7, vx: r.vx * .13, vz: r.vz * .13 }); if (Math.random() < .3) this.clod(b.x + r.vx * .05, b.z + r.vz * .05); } } p.run = k.kind === 'pass' ? 1.6 : 0; this.follow(p, k.to); this.ev({ t: 'kick', v: sp0, kind: k.kind, p, cross: !!k.cross, head: !!k.head, heel: k.clip === 'talon', loft: !k.ground });
  }
  follow(p, to) { // apres une passe, la commande suit le ballon
    if (!this.fifa || !to || to.keeper || to.human) return; const h = p.human ? p : this.humans.find(q => q.human && q.team === p.team && this.lone(q)); if (!h || !this.swap(h, to, true) || h !== p || p.idx >= 3) return;
    const s = Math.sign(this.goalZ(p.team)); p.spot = { x: p.c.x, z: s * Math.min(L / 2 - 6, p.c.z * s + 9), t: this.clock + 1.8 }; p.app = 1.8; p.appT = this.clock + 3; // le passeur part pour le une-deux
  }
  shootAt(p, dirx, dirz, pow, curve, lift) {
    const b = this.ball, gz = this.goalZ(p.team), dz = gz - b.z, g = Math.sign(dz) || 1, l = hyp(dirx, dirz) || 1; dirx /= l; dirz /= l; const head = Math.atan2(dirx, dirz), toG = Math.atan2(-b.x, dz), off = angDiff(head, toG), dist = hyp(b.x, dz), speed = 12.5 + 17 * pow, spin = -curve * 75;
    if (Math.abs(off) < .75 + (dist < 8 ? .4 : 0)) { // aide a la visee : dans le cadre, cote choisi au joystick
      const hit = b.x + Math.tan(clamp(Math.atan2(dirx * g, Math.abs(dirz) + .001), -1.2, 1.2)) * g * Math.abs(dz) * g, side = clamp(Math.abs(off) < .06 ? (b.x > 0 ? -.4 : .4) * (GW - .5) : hit, -GW + .42, GW - .42);
      let h = clamp(.25 + pow * 1.15 + lift * .9, .2, GH - .3); if (pow > .93) h += rnd(0, .9); return { pow, tx: side + rnd(-.25, .25) * (1 + pow), ty: h, tz: gz, speed, spin, kind: 'shot' };
    }
    const d = 8 + 16 * pow; return { pow, tx: b.x + dirx * d, ty: .3 + lift * 2 + pow * .8, tz: b.z + dirz * d, speed, spin, kind: 'shot' };
  }
  // vitesse de depart pour qu'un ballon au sol arrive a la bonne allure, et temps de trajet
  roll(d, end = 6.2) { let v = end, x = 0, t = 0; const g = .2 * (1 - .38 * env.wet) * (1 + .75 * env.snow) + .16 * (1 - .6 * env.wet), k = 1.1 * (1 - .38 * env.wet) * (1 + .75 * env.snow); while (x < d && t < 4) { v += (k + g * v + .0685 * v * v * (.17 + .25 / (1 + Math.exp((v - 11.5) / 1.5)))) * .02; x += v * .02; t += .02; } return [Math.min(v, 25), t]; }
  // ou sera-t-il ? ses appuis, son appel de balle, sans sortir du terrain
  ahead(q, t) { const c = q.c, r = q.spot && !q.human && !q.keeper ? q.spot : null, k = Math.min(t, 1.9); let x = c.x + c.vx * k * .82, z = c.z + c.vz * k * .82; if (r) { const dx = r.x - c.x, dz = r.z - c.z, d = hyp(dx, dz) || 1, e = Math.min(d, 5.6 * k) / d; x = lerp(x, c.x + dx * e, .45); z = lerp(z, c.z + dz * e, .45); } if (q.human) { const i = q.inp, l = hyp(i.x, i.z), T = i.sprint ? 7.5 : 5.2; if (l < .25) { x = c.x + c.vx * .15; z = c.z + c.vz * .15; } else { const u = t + .06; x = c.x + (c.vx * .15 + i.x / Math.max(1, l) * T * .85) * u; z = c.z + (c.vz * .15 + i.z / Math.max(1, l) * T * .85) * u; } } return [clamp(x, -W / 2 + 1.2, W / 2 - 1.2), clamp(z, -L / 2 + 1.5, L / 2 - 1.5)]; }
  passTo(p, q, loft) {
    const b = this.ball; let x = q.c.x, z = q.c.z, v = 10, t = .5; for (let i = 0; i < (loft ? 5 : 7); i++) { const d = hyp(x - b.x, z - b.z); if (loft) { v = clamp(9 + d * .46, 9.8, 23); t = solveShot(b, x, .75, z, v, 0, 22).t; } else [v, t] = this.roll(Math.max(1, d - .5), clamp(7.4 - d * .04, 5.4, 7.2)); [x, z] = this.ahead(q, t * 1.1 + .12); }
    return loft ? { pow: .5, tx: x, ty: .75, tz: z, speed: v, spin: 0, kind: 'pass', to: q } : { pow: .25, tx: x, ty: BR, tz: z, speed: v, spin: 0, ground: true, kind: 'pass', to: q };
  }
  // marge (en secondes) avant qu'un adversaire ne coupe la passe : negatif = interceptee
  margin(p, q, x = null, z = null) {
    const b = this.ball; if (x === null) { const k = this.passTo(p, q, false); x = k.tx; z = k.tz; } const dx = x - b.x, dz = z - b.z, d = hyp(dx, dz) || 1, v = this.roll(d)[0], A = []; let m = 2; for (const e of [.04, .09, .16, .25, .35, .46, .58, .7, .82, .93, 1]) { const w = e * d; A.push([b.x + dx * e, b.z + dz * e, w / (v * (1 - .22 * e))]); }
    for (const r of this.players) if (r.team !== p.team && r.stun <= 0 && !r.hu) for (const [ax, az, t] of A) m = Math.min(m, (hyp(ax - r.c.x - r.c.vx * .25, az - r.c.z - r.c.vz * .25) - .75) / 6.4 + .12 - t); return m;
  }
  startSlide(p, dx, dz) { if (!p.ok || p.slideCd > 0) return; const l = hyp(dx, dz) || 1, s = Math.max(6.5, hyp(p.c.vx, p.c.vz) + 1.8); p.gotBall = false; p.skill = null; p.slide = .62 * (1 + .55 * Math.max(env.wet, env.snow)); p.sl0 = p.slide; p.ss = Math.random() < .5 ? 1 : -1; { const b = this.ball, fr = this.owner && this.owner !== p ? Math.abs(angDiff(Math.atan2(dx, dz), this.owner.h)) : 9, r = Math.random(); p.sk3 = fr > 2.1 && r < .6 ? 'genou' : r < .34 ? 'tacle' : r < .62 ? 'assis' : r < .88 ? 'ciseaux' : 'genou'; } p.slideCd = p.human ? 1.5 : 2.2; p.sd2 = { x: dx / l * Math.min(s, 9), z: dz / l * Math.min(s, 9) }; p.h = Math.atan2(dx, dz); p.kick = null; p.queue = null; if (this.owner === p) this.owner = null; this.ev({ t: 'slide' }); }

  // ---------- commandes humaines ----------
  aim(p = this.me) { const i = p.inp; return hyp(i.x, i.z) > .25 ? [i.x, i.z] : [Math.sin(p.h), Math.cos(p.h)]; }
  canPlay(p) { return this.state === 'play' || this.state === 'set' && this.taker === p; }
  // ---------- gardien aux commandes ----------
  lacher(p, k) { const b = this.ball, c = p.c; b.holder = null; p.hold = 0; p.hm = 0; p.m = 1; p.h = Math.atan2(k.tx - c.x, k.tz - c.z); b.x = c.x + Math.sin(p.h) * .6; b.z = c.z + Math.cos(p.h) * .6; b.y = .5; p.noBall = .5; this.startKick(p, k); }
  relance(p, loft) { if (!p.ok) return; const q = this.mate(p), b = this.ball, [x, z] = this.aim(p), l = hyp(x, z) || 1; b.y = .5; this.lacher(p, q ? this.passTo(p, q, loft || hyp(q.c.x - p.c.x, q.c.z - p.c.z) > 22) : { tx: p.c.x + x / l * 14, ty: .5, tz: p.c.z + z / l * 14, speed: 14, spin: 0, kind: 'pass' }); }
  degage(p, pow) { if (!p.ok) return; const s = p.team ? -1 : 1; let [x, z] = this.aim(p); if (z * s < .2) z = s; const l = hyp(x, z) || 1, d = 16 + 34 * pow; this.lacher(p, { pow, tx: clamp(p.c.x + x / l * d, -W / 2 + 2, W / 2 - 2), ty: 1, tz: p.c.z + z / l * d, speed: 12 + d * .34, spin: 0, kind: 'pass', cross: 1 }); }
  // plongeon : la direction vient du pouce, la main finit le travail si c'est le bon cote
  plonge(p = this.me) {
    if (!p.keeper || this.ball.holder === p) return; const b = this.ball, c = p.c, i = p.inp, st = hyp(i.x, i.z) > .25, s = p.team ? -1 : 1; if (this.state === 'set') { p.pre = { x: i.x, z: i.z, t: this.clock }; return; }
    if (this.state !== 'play' || !p.ok || p.kick) return; if (this.owner === p) return this.degage(p, .6);
    let bd = 9, T = { x: b.x, y: b.y, z: b.z, t: .4 }; for (let k = 0; k < Math.min(11, this.path.length); k++) { const q = this.path[k], d = hyp(q[0] - c.x, q[2] - c.z) + Math.max(0, q[1] - 2) * 2 + k * .02; if (d < bd) { bd = d; T = { x: q[0], y: q[1], z: q[2], t: Math.max(.12, k * .1) }; } }
    let dx = T.x - c.x, dz = T.z - c.z, d = hyp(dx, dz), y = T.y, t = T.t; const bon = !st || (dx * i.x + dz * i.z) / (d || 1) / hyp(i.x, i.z) > .35;
    if (!bon || d > 4.6) { if (st) { dx = i.x; dz = i.z; } else if (d < .01) { dx = 1; dz = 0; } const l = hyp(dx, dz) || 1; d = 2.4; dx *= d / l; dz *= d / l; y = .9; t = .45; }
    else if (d < .55) { if (y > 1.45) { p.jump = .55; p.air = .5; for (let k = 0; k < N; k++) p.v[k * 3 + 1] += clamp((y - 1.7) / t + 3, 2, 4.4); this.ev({ t: 'dive', p }); return; } if (y < .5 && b.speed > 5) { p.dive = { t: 0, s: dx * Math.cos(p.h) - dz * Math.sin(p.h) > 0 ? 1 : -1, k: 'jambe', dur: .5 }; this.ev({ t: 'dive', p }); return; } }
    this.vole(p, dx, dz, d, y, t); this.ev({ t: 'dive', p });
  }
  vole(p, dx, dz, d, y, t) {
    const c = p.c, s = p.team ? -1 : 1, v = clamp((d - .5) / t, 2, 5.9 * (1 + .16 * p.f.plo)), l = hyp(dx, dz) || 1, vy = clamp((y - .7) / t * .6 + .5 * G * t, 1.2, 4.4), sd = dx * s >= 0 ? 1 : -1, k = y < .6 ? 'ras' : d > 1.4 && Math.random() < .65 ? 'envol' : 'claquette'; p.h = Math.atan2(-dz * sd, dx * sd);
    p.dive = { t: 0, s: sd, k, dur: clamp(t + .35, .5, .85), ang: k === 'ras' ? 1.52 : k === 'envol' ? clamp(1.62 - y * .2, 1.15, 1.5) : clamp(1.5 - y * .42, .7, 1.2) }; for (let k = 0; k < N; k++) { p.v[k * 3] += dx / l * v - c.vx; p.v[k * 3 + 1] += vy; p.v[k * 3 + 2] += dz / l * v - c.vz; }
  }
  keeperMe(p, dt) {
    const b = this.ball, c = p.c, i = p.inp, s = p.team ? -1 : 1, gz = -s * L / 2, l = hyp(i.x, i.z);
    if (b.holder === p) { p.hold = .5; p.hm = (p.hm || 0) + dt; let x = i.x, z = i.z; if ((c.z - gz) * s > PBZ - .8 && z * s > 0) z = 0; if (Math.abs(c.x) > PBX - .8 && x * c.x > 0) x = 0; if (l < .25) p.face = s > 0 ? 0 : Math.PI; if (p.hm > 8) this.relance(p, false); return [x * 1.6, z * 1.6, false]; }
    p.hm = 0; if (this.ramasse(p)) return [0, 0, false]; if (this.owner === p) return [i.x, i.z, i.sprint]; if (!i.sprint || l < .25) p.face = Math.atan2(b.x - c.x, b.z - c.z);
    if (l < .25) { const d = hyp(b.x, b.z - gz) || 1, out = clamp(d * .16, .6, 2.6), r = this.to(p, clamp(b.x / d * out * 1.1, -GW + .4, GW - .4), gz + s * Math.max(.5, (b.z - gz) * s / d * out), .15); return hyp(r[0], r[1]) > .05 && r[2] < 9 ? [r[0] * .8, r[1] * .8, r[2] > 4] : [0, 0, false]; } // pouce leve : il se replace seul
    return [i.x, i.z, i.sprint];
  }
  ramasse(p) { const b = this.ball, c = p.c; if (this.owner !== p || !p.ok || p.kick || b.holder || b.y > .6 || hyp(b.x - c.x, b.z - c.z) > .75 || Math.abs(b.z) < L / 2 - PBZ || Math.abs(b.x) > PBX) return false; this.prend(p); p.ram = .55; this.ev({ t: 'ramasse', p }); return true; }
  // le ballon est pris : il le ramene contre lui et reste couche dessus
  couve(p, s) { const x = p.x, nx = x[NECK * 3] - x[PEL * 3], nz = x[NECK * 3 + 2] - x[PEL * 3 + 2]; p.dive = null; p.stun = 0; p.fly = 0; p.hn = null; s = s || 1; p.hu = { k: 'ballon', t: 0, f: .35, s, dur: p.human ? 1.3 : rnd(1.4, 2.1) }; p.h = Math.atan2(nz * s, -nx * s); p.m = .22; p.t.fill(0); this.ev({ t: 'couve', p }); }
  prend(p) { const b = this.ball; b.holder = p; b.last = p.team; p.hold = 1.1; this.owner = p; this.lastTeam = p.team; this.receiver = null; }
  shoot(pow, curve = 0, lift = 0, p = this.me) { if (!this.canPlay(p)) return; if (this.ball.holder === p) return this.degage(p, pow); if (p.air > 0 && p.leap > 0) return this.bicycle(p, pow, curve); if (p.thr) { const [x, z] = this.aim(p), l = hyp(x, z) || 1, d = 5 + 15 * pow; return this.throwTo(p, p.c.x + x / l * d, p.c.z + z / l * d, null); } p.queue = { t: .65, pow, f: () => { const [x, z] = this.aim(p); return this.shootAt(p, x, z, pow, curve, lift); } }; }
  mate(p = this.me) { // meilleur partenaire dans la direction visee
    const [x, z] = this.aim(p); let best = null, bs = -9; for (const q of this.players) if (q !== p && q.team === p.team && !q.keeper && q.stun <= 0) { const dx = q.c.x - p.c.x, dz = q.c.z - p.c.z, d = hyp(dx, dz) || 1, s = (dx * x + dz * z) / d / (hyp(x, z) || 1) * 2 - Math.abs(d - 11) * .03 + clamp(this.margin(p, q), -.5, .4) * .9; if (s > bs) { bs = s; best = q; } } return best;
  }
  pass(loft, p = this.me) {
    if (!this.canPlay(p)) return; if (this.ball.holder === p) return this.relance(p, loft); if (p.thr) { const q = this.mate(p); if (q) this.throwTo(p, q.c.x + q.c.vx * .5, q.c.z + q.c.vz * .5, q); return; } if (this.set && this.set.type === 'corner') loft = true; const o = this.owner; if (o && o !== p && o.team === p.team) { p.callT = 1.3; this.ev({ t: 'call', p }); if (!(this.clock - o.call0 < 1.5)) o.call0 = this.clock; o.call = this.clock; o.caller = p; if (!o.human && !o.kick && o.queue && !o.skill) o.queue = null; { const k = o.kick, b = this.ball; if (!o.human && k && !k.done && k.kind === 'pass' && !k.cross && !k.head && Math.abs(angDiff(Math.atan2(p.c.x - b.x, p.c.z - b.z), Math.atan2(k.tx - b.x, k.tz - b.z))) < 1.5) { k.to = p; k.ground = this.margin(o, p) > .02; o.call = 0; } } if (!o.kick && o.ok) { if (o.keeper) o.hold = Math.min(o.hold, .05); o.next = Math.min(o.next, .12); } return; }
    if (this.fifa && (o ? o.team !== p.team : this.receiver !== p) && (p.keeper || loft || hyp(this.ball.x - p.c.x, this.ball.z - p.c.z) > 3) && (loft && !p.keeper ? this.gardien(p) : this.change(p))) return;
    if (!o || o.team !== p.team) { const b = this.ball; if (hyp(b.x - p.c.x, b.z - p.c.z) > 4) { p.callT = 1.3; this.ev({ t: 'call', p }); return; } }
    p.queue = { t: .55, f: () => { const q = this.mate(p); if (q) return this.passTo(p, q, loft); const [x, z] = this.aim(p), l = hyp(x, z) || 1, b = this.ball; return { pow: .25, tx: b.x + x / l * 8, ty: loft ? 1 : BR, tz: b.z + z / l * 8, speed: 11, ground: !loft, kind: 'pass' }; } };
  }
  // centre : ballon leve devant le but, vers le partenaire le mieux place
  cross(p = this.me) {
    if (!this.canPlay(p)) return; if (p.thr) { const g = this.goalZ(p.team), z = clamp(p.c.z + Math.sign(g) * 9, -L / 2 + 5, L / 2 - 5); return this.throwTo(p, p.c.x - Math.sign(p.c.x) * 11, z); }
    const g = this.goalZ(p.team), s = Math.sign(g); let best = null, bs = 99; for (const q of this.players) if (q.team === p.team && q !== p && !q.keeper && q.stun <= 0) { const d = hyp(q.c.x * .8, g - s * 5.5 - q.c.z) - (q.human ? 1 : 0) - (this.players.some(r => r.team !== p.team && hyp(r.c.x - q.c.x, r.c.z - q.c.z) < 1.2) ? 0 : 1.5); if (d < bs) { bs = d; best = q; } }
    p.queue = { t: .6, f: () => { const b = this.ball, near = best && bs < 9; let x = near ? best.c.x + best.c.vx * .7 : 0, z = near ? best.c.z + best.c.vz * .7 : g - s * 5.5; x = clamp(x, -W / 2 + 2, W / 2 - 2); z = clamp(z, -L / 2 + 2, L / 2 - 2); const d = hyp(x - b.x, z - b.z); if (best) best.run = 1.6; return { pow: .55, tx: x, ty: 1.75, tz: z, speed: clamp(9.5 + d * .43, 11, 24), spin: clamp((x - b.x) * .8, -14, 14), kind: 'pass', cross: 1, to: best }; } };
  }
  jump(p = this.me) { if (p.keeper) { if (this.state !== 'play' || !p.ok || p.kick || p.jump > 0) return false; p.jump = .55; p.air = .5; for (let k = 0; k < N; k++) p.v[k * 3 + 1] += 3.6; this.ev({ t: 'jump', p }); return true; }
    if (this.state !== 'play' || !p.ok || p.air > 0 || p.kick || p.skill || p.upCd > 0) return false; p.upCd = .35; p.leap = 1.2; p.air = 1.2; p.leapT = 0; let vy = 4.7; const b = this.ball, q = this.path[4]; let ax = 0, az = 0;
    if (b.y > 1 || q && q[1] > 1) { const dx = q[0] - p.c.x, dz = q[2] - p.c.z, d = hyp(dx, dz); if (d < 3.2) { ax = clamp(dx / .42 - p.c.vx, -3.2, 3.2); az = clamp(dz / .42 - p.c.vz, -3.2, 3.2); } } if (this.owner === p) this.owner = null;
    for (let i = 0; i < N; i++) { p.v[i * 3] += ax; p.v[i * 3 + 1] += vy; p.v[i * 3 + 2] += az; } this.ev({ t: 'jump', p }); return true;
  }
  bicycle(p, pow, curve = 0) { if (p.bike || p.keeper) return; p.bike = { t: 0, pow, curve, done: false }; p.queue = null; for (let i = 0; i < N; i++) p.v[i * 3 + 1] += 1; this.ev({ t: 'bike', p }); }
  flying(p, dt) {
    const c = p.c, b = this.ball, k = p.bike; p.leapT += dt; if (!k) { if (p.leapT > .25 && c.vy < 0 && c.y < 1.02) { p.air = 0; p.leap = 0; } return; }
    k.t += dt; const d = hyp(b.x - c.x, b.y - c.y - .3, b.z - c.z); if (!k.done && k.t > .1 && k.t < .75 && d < 1.45 && !b.holder && b.y > .5) {
      k.done = true; const g = this.goalZ(p.team), gd = hyp(b.x, g - b.z), [ax, az] = this.aim(p); let r; if (gd < 26) { const side = clamp(hyp(p.inp.x, p.inp.z) > .3 ? p.inp.x * 3 : b.x > 0 ? -1.6 : 1.6, -GW + .5, GW - .5); r = solveShot(b, side + rnd(-.3, .3), rnd(.5, 1.7), g, 17 + 9 * k.pow, -k.curve * 50); } else r = solveShot(b, b.x + ax * 14, .6, b.z + az * 14, 18, 0);
      b.vx = r.vx; b.vy = r.vy; b.vz = r.vz; b.wy = -k.curve * 50; b.wx = r.vz * 2; b.wz = -r.vx * 2; p.noBall = .5; this.owner = null; this.lastTouch = p; this.lastTeam = b.last = p.team; this.receiver = null; this.ev({ t: 'kick', v: 24, kind: 'shot', p, bike: 1 });
    }
    if (k.t > .3 && c.y < .62 || k.t > 1.4) { const hit = k.done; p.bike = null; p.leap = 0; p.air = 0; p.stun = hit ? .5 : .85; p.m = .02; this.wearAt(c.x, c.z, .5, .4); this.ev({ t: 'land', x: c.x, z: c.z }); if (!hit) this.down(p, 'vent', .3); }
  }
  tackleDown(p = this.me) { if (this.state === 'play' && this.owner === p) { p.hold2 = this.clock; return; } if (this.state === 'play' && this.owner !== p && this.grab(p)) { p.held = this.clock; return; } this.tackle(p); }
  tackleUp(p = this.me) { if (p.hold2 !== undefined) { if (this.owner === p) this.skill(p, p.inp.x, p.inp.z); p.hold2 = undefined; } if (p.pull && p.held !== undefined) { const q = this.clock - p.held < .18; if (q) { p.pull = null; this.tackle(p); } else p.pull.max = 0; } p.held = undefined; }
  tackle(p = this.me) { const [x, z] = this.aim(p); if (this.state === 'play' && this.owner === p) return void this.skill(p, p.inp.x, p.inp.z); if (this.state === 'play' || this.state === 'goal') this.startSlide(p, x, z); }

  // ---------- IA ----------
  predict() {
    const b = this.ball; this.path.length = 0; Object.assign(probe, b, { holder: null });
    for (let i = 0; i <= 26; i++) { this.path.push([probe.x, probe.y, probe.z]); for (let k = 0; k < 3; k++) { ballForces(probe, 1 / 30); ballGround(probe, 1 / 30); } }
  }
  assign() {
    for (const p of this.players) {
      p.eta = 9; p.ix = this.ball.x; p.iz = this.ball.z; if (p.stun > 0) continue;
      for (let i = 0; i < this.path.length; i++) { const q = this.path[i]; if (q[1] > 1) continue; const d = hyp(q[0] - p.c.x, q[2] - p.c.z) - .4; if (d / 6.6 <= i * .1 + .02) { p.eta = i * .1 + d * .001; p.ix = clamp(q[0], -W / 2, W / 2); p.iz = clamp(q[2], -L / 2, L / 2); break; } }
    }
    this.chaser = [null, null]; for (const p of this.players) if (!p.keeper) { const c = this.chaser[p.team], e = p.eta + (p.human ? .0 : 0) - (p === this.receiver && this.clock - this.recT < 2.6 ? 1.4 : 0) + this.duty(p); if (!c || e < c.e) this.chaser[p.team] = { p, e }; }
  }
  // ---------- changement de joueur : on pilote celui qui a (ou va avoir) le ballon ----------
  lone(p) { let n = 0; for (const q of this.humans) if (q.human && q.team === p.team) n++; return n === 1; }
  swap(p, q, lock, gk) { // la commande passe de p a q
    if (!this.fifa || !p || !q || p === q || !p.human || q.human || q.keeper && !gk || q.ref || q.team !== p.team) return false;
    const i = p.inp; p.human = false; q.human = true; q.callT = 0; q.inp = { x: i.x, z: i.z, sprint: i.sprint }; p.inp = { x: 0, z: 0, sprint: false }; p.hold2 = p.held = undefined; if (p.pull) p.pull.max = 0; p.next = Math.max(p.next || 0, .2); p.spot = null; p.auto = null;
    if (q !== this.receiver && !q.kick) q.queue = null; q.hold2 = q.held = undefined; q.auto = lock ? { x: i.x, z: i.z, t: this.clock } : null; q.ctl = p.ctl = this.swT = this.clock;
    for (let k = 0; k < this.humans.length; k++) if (this.humans[k] === p) this.humans[k] = q; if (this.me === p) this.me = q; if (this.me2 === p) this.me2 = q; this.ev({ t: 'swap', p: q }); return true;
  }
  gardien(p) { const g = this.players.find(q => q.keeper && q.team === p.team); return g && g !== p ? this.swap(p, g, false, true) : false; }
  change(p) { // bouton Changer : le mieux place pour defendre, puis le suivant
    const b = this.ball, o = this.owner, s = Math.sign(-this.goalZ(p.team)); let best = null, bs = 1e9; const tx = b.x + b.vx * .35, tz = b.z + b.vz * .35;
    for (const q of this.players) { if (q.team !== p.team || q === p || q.keeper || q.human || q.stun > 0 || q.up > 0) continue; let d = hyp(tx - q.c.x, tz - q.c.z); if (o && (q.c.z - tz) * s < 0) d += 3; if (this.clock - (q.ctl || -9) < 1.6) d += 25; if (d < bs) { bs = d; best = q; } }
    return this.swap(p, best);
  }
  switching() {
    if (!this.fifa || this.state !== 'play') return; const o = this.owner, b = this.ball;
    for (const p of this.humans.slice()) {
      if (!p.human || !this.lone(p) || o === p || this.clock - (p.ctl || -9) < .3) continue;
      if (o && o.team === p.team) { if (!o.keeper && o.ok) this.swap(p, o); continue; }
      if (b.holder || this.receiver && this.receiver.team === p.team && this.clock - this.recT < 2.5) continue;
      if (p.keeper) continue;
      // en defense : seulement si le joueur est vraiment hors du coup
      if (this.clock - (p.ctl || -9) < 1.3 || p.pull || p.slide > 0 || p.kick || p.queue || p.held !== undefined) continue;
      const d = hyp(b.x - p.c.x, b.z - p.c.z); if (p.stun > .5 || d > 13) { let n = 99; for (const q of this.players) if (q.team === p.team && !q.keeper && !q.human && q.stun <= 0) n = Math.min(n, hyp(b.x - q.c.x, b.z - q.c.z)); if (n < d - 6 || p.stun > .5) this.change(p); }
    }
  }
  // chacun son role : on ne part pas chasser le ballon n'importe ou
  duty(p) { if (p.human || p === this.receiver) return 0; const z = this.ball.z * (p.team ? -1 : 1), near = p.eta < .7; if (p.idx >= 3 && z > 2.5) return 5; return near ? 0 : p.idx >= 3 ? (z > 2 ? 2.2 : 0) : p.idx < 2 ? (z < -12 ? 1.6 : 0) : 0; }
  control(p, dt) {
    const w = p.want, c = p.c, b = this.ball; for (const k of ['touch', 'reach', 'noBall', 'slideCd', 'jump', 'callT', 'card', 'burnt', 'skCd', 'poing', 'ram', 'fool', 'floppy', 'upCd', 'soCd', 'pullCd', 'kn', 'flip', 'limp', 'duck0']) if (p[k] > 0) p[k] -= dt;
    // etats du corps
    if (p.fly > 0) { p.fly -= dt; if (p.stun > 0 && c.y > .45) { const a = this.clock * 19 + p.idx; for (const [i, k] of [[HAL, 1], [HAR, -1], [FTL, -.7], [FTR, .7]]) { p.v[i * 3] += Math.sin(a) * k * .55; p.v[i * 3 + 1] += Math.cos(a * 1.1) * k * .5; p.v[i * 3 + 2] += Math.cos(a) * k * .55; } } }
    if (p.stun > 0 && p.kind && p.fly < .9 && c.y < .42) { p.kind = null; this.wearAt(c.x, c.z, .45, .3); p.dirt = Math.min(1, p.dirt + .07 + .1 * env.wet); this.ev({ t: 'land', x: c.x, z: c.z }); }
    if (p.keeper && p.stun > 0 && this.clock - (p.lastD || -9) < 1 && !b.holder && this.state === 'play' && b.y < .6 && b.speed < 5 && hyp(b.x - c.x, b.z - c.z) < .95 && Math.abs(b.z) > L / 2 - PBZ && Math.abs(b.x) < PBX) { this.prend(p); this.couve(p, p.ds); this.ev({ t: 'save', v: 6, c: 1, p }); return; }
    if (p.stun > 0) { p.stun -= dt; p.m = .02; if (p.stun <= 0) { const s = hyp(c.vx, c.vz); if (s > 1.6) p.stun = .1; else if (p.hn) { // il reste au sol et se tient la ou ca fait mal
        const x = p.x, nx = x[NECK * 3] - x[PEL * 3], nz = x[NECK * 3 + 2] - x[PEL * 3 + 2], k = p.hn; p.hn = null; p.hu = { k, t: 0, f: rnd(.55, .8), s: Math.random() < .5 ? 1 : -1, dur: p.human ? 1.5 : k === 'ventre' ? 1.1 : rnd(1.9, 3) }; p.h = k === 'cote' ? Math.atan2(nz * p.hu.s, -nx * p.hu.s) : k === 'ventre' ? Math.atan2(nx, nz) : Math.atan2(-nx, -nz); p.m = .12; p.t.fill(0); this.ev({ t: 'hurt', k, p }); }
      else { p.up = 1; p.m = .12; p.t.fill(0); } } }
    else if (p.hu) { const q = p.hu; q.t += dt; p.m = Math.min(.8, p.m + dt * 1.5); w.vx = w.vz = 0; if (q.t > q.dur || p.human && q.t > .7 && hyp(p.inp.x, p.inp.z) > .5) { p.hu = null; p.up = 1; p.m = .25; p.limp = q.k === 'visage' || q.k === 'ventre' ? 0 : 6; p.t.fill(0); } return; }
    else if (p.up > 0) { p.up -= dt * (p.human ? 1.75 : 1.5); p.m = clamp(p.m + dt * 1.7, 0, .85); }
    else p.m = Math.min(1, p.m + dt * 1.6);
    if (p.air > 0) { p.air -= dt; if (p.leap > 0) this.flying(p, dt); if (p.air <= 0) p.leap = 0; if (p.stun > 0) { w.vx = w.vz = 0; return; } }
    if (p.slide > 0) { p.slide -= dt; const q = clamp(p.slide / .62, 0, 1); w.vx = p.sd2.x * (.35 + .65 * q); w.vz = p.sd2.z * (.35 + .65 * q); if (p.slide <= 0) { p.up = .7; p.m = .6; } return this.dynLean(p, dt, 0, 0); }
    if (debout(p.dive)) { p.dive.t += dt; p.m = 1; if (p.dive.t > (p.dive.k === 'jambe' ? .5 : .7)) { p.dive = null; p.up = .6; p.m = .6; } w.vx = w.vz = 0; return; }
    if (p.dive) { p.dive.t += dt; p.m = p.dive.t < .3 ? 1 : Math.max(.3, 1 - (p.dive.t - .3) * 2.2); if (p.dive.t > .25 && c.y < .4 || p.dive.t > 1.4) { const ds = p.dive.s; p.dive = null; p.lastD = this.clock; if (b.holder === p) this.couve(p, ds); else { p.stun = .42; p.ds = ds; } p.m = b.holder === p ? .22 : .02; p.dirt = Math.min(1, p.dirt + .12 + .12 * env.wet); this.wearAt(c.x, c.z, .5, .25); this.ev({ t: 'land', x: c.x, z: c.z }); } w.vx = w.vz = 0; return; }
    if (p.stun > 0) { w.vx = w.vz = 0; return; }
    let x = 0, z = 0, spr = false; p.face = null;
    if (p.ref) [x, z, spr] = this.refAI(p, dt); else if (this.state === 'play' || (this.state === 'reset')) { if (p.human) { x = p.inp.x; z = p.inp.z; spr = p.inp.sprint; if (p.auto) { const a = p.auto, l = hyp(x, z), l0 = hyp(a.x, a.z); if (this.owner === p || this.receiver !== p || this.clock - a.t > 3) p.auto = null; else if (l < .25) a.x = a.z = 0; else if (l0 < .25 ? this.clock - a.t > .12 : (x * a.x + z * a.z) / l / l0 < .8) p.auto = null; }
      if (p.auto && p.eta < 4) { const dx = p.ix - c.x, dz = p.iz - c.z, d = hyp(dx, dz) || 1, k = Math.min(1, d * 1.5); x = dx / d * k; z = dz / d * k; spr = d > 2.5; } else if (p === this.receiver && this.owner !== p && this.clock - this.recT < 3 && p.eta < 4) { const dx = p.ix - c.x, dz = p.iz - c.z, d = hyp(dx, dz), l = hyp(x, z); if (l < .2 && d < 5 && d > .15) { x = dx / d * Math.min(1, d); z = dz / d * Math.min(1, d); } else if (d < 3 && d > .2 && l >= .2 && (dx * x + dz * z) / d / l > -.4) { x += dx / d * .55; z += dz / d * .55; } } } else if (this.state === 'play') [x, z, spr] = p.keeper ? this.keeperAI(p, dt) : this.fieldAI(p, dt); if (p.human && p.keeper && this.state === 'play') [x, z, spr] = this.keeperMe(p, dt); if (!p.human && !p.keeper && p.idx >= 3 && this.state === 'play') { const s = p.team ? -1 : 1, q = c.z * s; if (q > -.5 && z * s > 0) z = 0; if (q > 1.5 && this.owner !== p) { z = -s; spr = q > 8; } } }
    else if (this.state === 'set' && this.set) {
      const k = this.set, dx = c.x - k.x, dz = c.z - k.z, d = hyp(dx, dz) || 1, g = this.goalZ(k.team), own = p.team ? L / 2 : -L / 2;
      if (p === this.taker) this.takerAI(p, dt); else if (p.keeper) { const t = this.goalZ(1 - p.team); if (k.type === 'pen' && p.team !== k.team) { x = p.human ? (Math.abs(c.x + p.inp.x * .1) < GW - .3 ? p.inp.x * .5 : 0) : Math.sin(this.clock * 5.5) * .8 - c.x * .5; } else { const r = this.to(p, clamp(k.x * .12, -1.6, 1.6), own - Math.sign(own) * .6, .15); x = r[0]; z = r[1]; } p.face = Math.atan2(-dx, -dz); }
      else if (p.human) { x = p.inp.x; z = p.inp.z; spr = p.inp.sprint; if (k.type === 'pen') x = z = 0; } else if (k.type === 'throw' || k.type === 'free' && !p.wall) [x, z, spr] = this.fieldAI(p, dt); else p.face = Math.atan2(-dx, -dz);
      const R = p.team === k.team ? 2 : k.type === 'throw' ? 2.6 : 4.4; if (p !== this.taker && !p.keeper && d < R) { x = dx / d; z = dz / d; }
    }
    else if ((this.state === 'goal' || this.state === 'end') && this.cheer === p.team && !p.keeper) {
      const k = this.star && this.star.team === p.team ? this.star : null, el = this.state === 'goal' ? 4.6 - this.st : 2, dx = k ? k.c.x - c.x : 0, dz = k ? k.c.z - c.z : 0, d = hyp(dx, dz), mv = p.human && hyp(p.inp.x, p.inp.z) > .2, gz = this.goalZ(p.team);
      if (p === k && this.state === 'goal') { if (mv) { x = p.inp.x; z = p.inp.z; } else { const s = Math.sign(gz), cx = Math.sign(c.x || 1) * (W / 2 - 4) - c.x, cz = gz - s * 6 - c.z, q = hyp(cx, cz) || 1; x = cx / q; z = cz / q; } spr = true; if (el > .75 && !p.done && p.ok) { p.done = 1; if (p.cel === 'genoux') { p.kn = 1.7; p.h = Math.atan2(x, z); p.sd2 = { x: x * 6.6, z: z * 6.6 }; p.dirt = Math.min(1, p.dirt + .12); this.ev({ t: 'cel', kind: 'genoux', p }); } else if (p.cel === 'salto') { p.flip = .85; p.air = .85; for (let i = 0; i < N; i++) p.v[i * 3 + 1] += 4.4; this.ev({ t: 'cel', kind: 'salto', p }); } else this.ev({ t: 'cel', kind: p.cel, p }); } if (p.cel === 'danse' || p.cel === 'robot') if (el > .75) x = z = 0; if (p.cel === 'avion') { const a = this.clock * 1.5, q = hyp(x, z) || 1; x = x / q * .5 + Math.sin(a) * .7; z = z / q * .5 + Math.cos(a) * .7; } if (p.kn > 0) { if (Math.random() < .5) this.ev({ t: 'dirt', x: c.x, z: c.z, n: 2, vx: c.vx * .3, vz: c.vz * .3 }); this.wearAt(c.x, c.z, .25, .12); } }
      else if (mv) { x = p.inp.x; z = p.inp.z; } else if (k && this.state === 'goal' && d > 1.1) { x = dx / d; z = dz / d; spr = true; if (d < 2.4 && el > 2.4 && p.ok && !p.done) { p.done = 1; p.launch(1.2, 'flop', dx, dz, .35); this.ev({ t: 'flop' }); } } else if (this.state === 'end') { const a = this.clock * 1.2 + p.idx * 2; x = Math.sin(a) * .6; z = Math.cos(a) * .6; }
    }
    if (p.vex) { const v = p.vex; v.t += dt; if (this.state !== 'goal') p.vex = null; else { const dx = v.x - c.x, dz = v.z - c.z, d = hyp(dx, dz); if (v.k === 0) { if (d > .72) { x = dx / d * .75; z = dz / d * .75; } else { v.k = 1; v.t = 0; p.h = Math.atan2(dx, dz); p.kick = { t: 0, wind: .2, fol: .4, side: 1, pow: 1, clip: 'tir', bx: .05, by: .2, bz: .5, tx: v.x, tz: v.z, kind: 'x', done: true, solo: 1 }; } p.face = Math.atan2(dx, dz); } else if (v.k === 1) { p.face = p.h; if (v.t > .2 && !v.hit) { v.hit = 1; this.ev({ t: 'post', v: 9, vex: 1, p }); } if (v.t > .5) { v.k = 2; v.t = 0; } } else p.face = p.h; } }
    const l = hyp(x, z); if (l > 1) { x /= l; z /= l; }
    const run = hyp(c.vx, c.vz); if (!p.keeper && !p.ref) { const L0 = this.state === 'play'; p.stam = clamp(p.stam + (run > 6 ? -(L0 ? .034 : 0) * (1 - .25 * p.f.phy) : run > 3.8 ? .012 : .055) * dt, 0, 1); if (p.stam < .07 && run > 5 && p.ok && Math.random() < .3 * dt) { p.launch(1, 'flop', c.vx, c.vz, .1); this.down(p, 'fatigue', .3); } } p.unb *= Math.exp(-1.6 * dt); if (p.shoe && (p.shoeT -= dt) <= 0) p.shoe = 0;
    let top = (spr ? 7.5 : 5.2) * (.8 + .2 * Math.min(1, p.stam * 3)); if (p.pulled > 0) top *= .58; if (p.limp > 0) top *= .86; if (p.pull) top *= p.pull.k === 2 && p.pull.t > .3 ? .62 : .95; if (p.vex) top *= .8; if (p.ref) top *= .9; if (!p.human) top *= p.team ? this.level.speed : .95; top *= 1 + .1 * p.f.vit; if (this.owner === p) top *= .93; if (this.owner === p && l > .3) { const cs = hyp(c.vx, c.vz); if (cs > 4) top *= .62 + .38 * clamp((c.vx * x + c.vz * z) / cs / Math.min(1, l) + .25, 0, 1); } if (p.up > 0) top *= .25 + .5 * (1 - p.up); if (p.kick) top *= p.kick.t > p.kick.wind ? .45 : .7; if (p === this.taker) top = 0; if (p.hold > 0) top *= .4; if (p.kn > 0) { const q = p.kn / 1.7; w.vx = p.sd2.x * q; w.vz = p.sd2.z * q; return this.dynLean(p, dt, 0, 0); }
    w.vx = x * top; w.vz = z * top;
    // c'est le joueur qui va au ballon, jamais l'inverse
    p.iv = [w.vx, w.vz]; if (this.owner === p && !p.skill && !p.thr && !b.holder && this.state === 'play') {
      const l1 = hyp(x, z), ux = l1 > .3 ? x / l1 : Math.sin(p.h), uz = l1 > .3 ? z / l1 : Math.cos(p.h), q = p.kick ? .32 : .42, T = .12, ex = b.x + b.vx * T - ux * q - c.x - c.vx * T, ez = b.z + b.vz * T - uz * q - c.z - c.vz * T, al = ex * ux + ez * uz, sx = ex - ux * Math.max(0, al), sz = ez - uz * Math.max(0, al), er = hyp(sx, sz), k = p.kick ? 1 : clamp((er - .12) / .5, 0, 1), m = hyp(ex, ez) || 1, v = p.kick ? Math.min(3.5, m * 6) : Math.min(Math.max(top, 4), m * 5.5); if (p.kick || l1 < .3) { w.vx = w.vx * (p.kick ? 1 : 0) + ex / m * Math.min(v, 3.5); w.vz = w.vz * (p.kick ? 1 : 0) + ez / m * Math.min(v, 3.5); } else { w.vx = lerp(w.vx, ex / m * v, k * .94); w.vz = lerp(w.vz, ez / m * v, k * .94); }
    }
    const s = hyp(w.vx, w.vz);
    let th = p.h; if (p.turn) { if ((p.turn.t -= dt) <= 0) p.turn = null; else th = p.turn.h; } if (p.turn) ; else if (p.kick && !p.kick.head && this.state === 'play' && p.kick.clip !== 'talon') th = Math.atan2(p.kick.tx - c.x, p.kick.tz - c.z); else if (p.pull) th = Math.atan2(p.pull.q.c.x - c.x, p.pull.q.c.z - c.z); else if (p.face !== null) th = p.face; else if (s > .5) th = Math.atan2(w.vx, w.vz); else if (this.owner !== p) th = Math.atan2(b.x - c.x, b.z - c.z);
    const dh = angDiff(th, p.h), rate = (p.up > 0 ? 3 : 11) * dt; p.h += clamp(dh * .25, -rate, rate); this.dynLean(p, dt, w.vx - c.vx, w.vz - c.vz);
    if (p.wallT > 0 && (p.wallT -= dt) <= 0) p.wall = false; if (p.thr) this.throwing(p, dt); if (p.skill) this.skilling(p, dt);
    // sol trempe : un virage trop sec et c'est la chute
    const slick = Math.max(env.wet, env.snow * .8); if (slick > .45 && p.ok && !p.keeper && s > 4.5) { const v = hyp(c.vx, c.vz); if (v > 5.6 && (c.vx * w.vx + c.vz * w.vz) / (v * s) < .1 && Math.random() < (p.human ? .5 : 1) * slick * dt) { p.launch(.8, 'flip', c.vx, c.vz, .12); this.down(p, 'glisse', .3); } }
    // duel aerien
    if (!p.human && !p.keeper && !p.ref && this.state === 'play' && p.ok && !p.queue && !p.kick && !p.trap && !b.holder && b.y > 1.25 && b.y < 2.5 && b.vy < 2 && hyp(b.x - c.x, b.z - c.z) < 1.25 && this.clock > (p.hd || 0)) { p.hd = this.clock + 1.2; if (hyp(b.x, this.goalZ(p.team) - b.z) < 15 && b.y > 1.5 && Math.random() < .25 && this.jump(p)) this.bicycle(p, .6); else if (Math.random() < .75) { const s = p.team ? -1 : 1, gz = this.goalZ(p.team), gd = hyp(b.x, gz - b.z), q = this.players.filter(m => m.team === p.team && m !== p && !m.keeper && m.stun <= 0).sort((a, d) => (d.c.z - a.c.z) * s)[0]; p.queue = { t: .4, f: () => gd < 13 ? { pow: .5, tx: rnd(-2, 2), ty: rnd(.3, 1.6), tz: gz, speed: 17, spin: 0, kind: 'shot' } : q ? { pow: .3, tx: q.c.x, ty: .5, tz: q.c.z, speed: 11, spin: 0, kind: 'pass', to: q } : null }; } }
    // frappes
    if (p.queue) { p.queue.t -= dt; const d = hyp(b.x - c.x, b.z - c.z), o = this.owner; if (p.queue.t <= 0) { const w = p.queue.pow > .45 && d < 2.4 && p.ok && b.y < 1.2 && o !== p; p.queue = null; if (w) { p.launch(.85, 'flip', Math.sin(p.h), Math.cos(p.h), .3); this.down(p, 'vent', .3); } } else if (p.ok && !b.holder && d < (o === p ? 1.02 : .95) && b.y < 2.15) { const k = p.queue.f(); if (k) this.startKick(p, k); } }
    if (p.kick) { const k = p.kick; k.t += dt; if (k.t >= k.wind && !k.done) this.strike(p); if (k.t > k.wind + k.fol) p.kick = null; }
  }
  dynLean(p, dt, ax, az) { const s = Math.sin(p.h), c = Math.cos(p.h), k = 1 - Math.exp(-8 * dt); p.lx += (clamp((ax * c - az * s) * 1.8, -7, 7) - p.lx) * k; p.lz += (clamp((ax * s + az * c) * 1.8, -8, 7) - p.lz) * k; }
  to(p, x, z, stop = .25) { const dx = x - p.c.x, dz = z - p.c.z, d = hyp(dx, dz); if (d < stop) return [0, 0, d]; const k = Math.min(1, d / 1.1); return [dx / d * k, dz / d * k, d]; }
  lane(x0, z0, x1, z1, team) { let m = 9; const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1; for (const q of this.players) if (q.team !== team && q.stun <= 0) { const t = ((q.c.x - x0) * dx + (q.c.z - z0) * dz) / l; if (t < .04 || t > 1) continue; m = Math.min(m, hyp(q.c.x - x0 - dx * t, q.c.z - z0 - dz * t)); } return m; }
  fieldAI(p, dt) {
    const b = this.ball, lv = p.team ? this.level : LEVELS.normal, s = p.team ? -1 : 1, gz = this.goalZ(p.team), me = p.c, o = this.owner; p.next -= dt;
    if (this.state === 'play' && o === p) {
      const gd = hyp(me.x, gz - me.z); let near = 9, nq = null; for (const q of this.players) if (q.team !== p.team && q.stun <= 0) { const d = hyp(q.c.x - me.x, q.c.z - me.z); if (d < near) { near = d; nq = q; } }
      if (p.next <= 0 && !p.kick && !p.queue) {
        p.next = lv.think * rnd(.6, 1.1); const called = p.call && this.clock - p.call < 1.6; p.call = 0;
        const go = (q, loft) => { p.queue = { t: .6, f: () => this.passTo(p, q, loft) }; }, kick = k => { p.queue = { t: .5, f: () => k }; }, role = p.idx, zc = me.z * s, wing = Math.abs(me.x) > W / 2 - 15, deep = (gz - me.z) * s, mates = this.players.filter(q => q.team === p.team && q !== p && !q.keeper && q.stun <= 0 && !q.hu);
        const inBox = mates.filter(q => Math.abs(q.c.x) < 8 && (gz - q.c.z) * s < 12 && (gz - q.c.z) * s > 1.5).length;
        if (called && p.caller && p.caller.team === p.team) { const mg = this.margin(p, p.caller); if (mg > -.05 || near < 1.6 || this.clock - p.call0 > .7) go(p.caller, mg < -.1); else { p.call = this.clock; p.next = .1; } }
        else if (gd < 24 && Math.abs(me.x) < 14 && this.lane(b.x, b.z, 0, gz - s * 1.6, p.team) > (gd < 16 ? .25 : .5) && (gd < 16 || Math.random() < .6)) {
          const kp = this.players.find(q => q.keeper && q.team !== p.team), sd = kp.c.x > .1 ? -1 : kp.c.x < -.1 ? 1 : Math.random() < .5 ? -1 : 1, e = lv.err; const lob = Math.abs(kp.c.z - gz) > 4 && hyp(kp.c.x - me.x, kp.c.z - me.z) > 3 && Math.random() < .55; if (lob) kick({ pow: .4, tx: rnd(-1.2, 1.2), ty: 1.5, tz: gz, speed: clamp(8.5 + gd * .42, 11, 17), spin: 0, kind: 'shot' }); else kick({ pow: .7, tx: sd * (GW - .55) + rnd(-e, e), ty: rnd(.3, 1.5) + rnd(0, e * .5), tz: gz, speed: rnd(19, 25), spin: rnd(-30, 30), kind: 'shot' });
        } else if (wing && deep < 23 && (inBox > 0 || deep < 13) && Math.random() < (deep < 15 ? .95 : .6)) this.cross(p);
        else {
          // meilleure passe : sure d'abord, puis vers l'avant, demarquee, dans la course
          let best = null, bs = near < 1.7 ? -.15 : near < 3 ? .35 : role >= 3 ? .3 : role === 2 ? .55 : deep < 26 ? 1.25 : .9, bl = false; for (const q of mates) {
            const d = hyp(q.c.x - me.x, q.c.z - me.z); if (d < 4 || d > 38) continue; const mg = this.margin(p, q), far = d > 15 && this.lane(q.c.x - .01, q.c.z - .01, q.c.x, q.c.z, p.team) > 1 ? 1 : 0; let op = 9; for (const r of this.players) if (r.team !== p.team && r.stun <= 0) op = Math.min(op, hyp(r.c.x - q.c.x, r.c.z - q.c.z)); const loft = mg < .04; if (loft && (!far || op < (near < 2 ? 4 : 6) || (q.c.z - me.z) * s < 3 && near > 1.6)) continue; if (!loft && mg < .1 && near > 1.4) continue;
            const fw = (q.c.z - me.z) * s, sc = clamp(fw, -12, 20) * .085 + Math.min(op, 6) * .17 + Math.min(mg, .6) * .9 - .35 - (loft ? 1.3 : 0) + (q.app > 0 ? .75 : 0) + (hyp(q.c.x, gz - q.c.z) < 14 && op > 1.6 ? .5 : 0) + (q.human ? .18 : 0) + (Math.abs(q.c.x) > 8 && q.c.z * s > 4 ? .45 : 0) - (q.c.z * s < -L / 2 + 12 ? .5 : 0) + rnd(-.15, .15); if (sc > bs) { bs = sc; best = q; bl = loft; }
          }
          if (best) go(best, bl);
        }
      }
      // conduite : vers le but, en evitant l'adversaire le plus proche
      // un attaquant excentre file vers la ligne de but pour centrer ; un defenseur ou le milieu avance peu
      const dp = (gz - me.z) * s, wide = p.idx < 3 && Math.abs(me.x) > 5 && dp > 6 && dp < 38; let dx = wide ? Math.sign(me.x) * (W / 2 - 5) - me.x : -me.x * .5, dz = wide ? gz - s * 4.5 - me.z : gz - me.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; if (gd > 12 && !wide) { dx *= .4; } if (p.idx >= 3 && me.z * s > -3) dz *= .15;
      for (const q of this.players) if (q.team !== p.team) { const ex = me.x - q.c.x, ez = me.z - q.c.z, d = hyp(ex, ez); if (d < 4 && -(ex * dx + ez * dz) > -.5) { const si = (ex * dz - ez * dx) > 0 ? 1 : -1, k = (4 - d) / 4 * 1.5; dx += dz * si * k; dz -= dx * si * k * .4; } }
      if (Math.abs(me.x) > W / 2 - 2.6) dx = -Math.sign(me.x) * .9; if (near < 2.7 && near > 1 && p.skCd <= 0 && Math.random() < .9 * dt) { this.trick(p, ['passement', 'croqueta', 'elastico', 'crochet', 'corps', 'feinte', 'roulette', 'rateau', 'pont', 'sombrero'][rnd(10) | 0], Math.random() < .5 ? 1 : -1); } return [dx, dz, (near > 2 || gd < 12) && p.stam > .2];
    }
    const role = p.idx; const ch = this.chaser[p.team], foe = o && o.team !== p.team, ours = o && o.team === p.team;
    const hum = this.humans.filter(q => q.human && q.team === p.team).sort((a, c) => a.eta - c.eta)[0] || null; let chase = ch && ch.p === p; if (!chase && hum && ch.p === hum && !ours) { let sec = null; for (const q of this.players) if (q.team === p.team && !q.human && !q.keeper && (!sec || q.eta < sec.eta)) sec = q; chase = sec === p && (p.eta < hum.eta + .5 || foe); }
    if (b.holder || this.state === 'set' || this.receiver && this.receiver !== p && this.receiver.team === p.team && this.receiver.stun <= 0 && this.clock - this.recT < 2.2) chase = false;
    if (p.fool > 0) { const s1 = Math.sin(p.h), c1 = Math.cos(p.h); return [c1 * p.fd * .8, -s1 * p.fd * .8, false]; }
    if (chase && !ours) {
      if (foe) {
        const d = hyp(o.c.x - me.x, o.c.z - me.z), gx = -b.x, gg = -gz - b.z, l = hyp(gx, gg) || 1, since = this.clock - (this.ownT || 0), danger = l < 15, calm = lv.calm * (danger ? .35 : 1);
        if (p.pull) { const r = this.to(p, o.c.x - Math.sin(o.h) * .7, o.c.z - Math.cos(o.h) * .7, .05); return [r[0], r[1], true]; }
        if (p.bite > 0) p.bite -= dt; else if (since > calm && d < 4 && p.ok && this.clock > (p.biteT || 0)) { // il se jette : pied en avant, tacle, ou main au maillot
          const r = Math.random(); p.biteT = this.clock + lv.bite * rnd(.7, 1.5) * (danger ? .6 : 1); p.bite = rnd(.7, 1.05); if (d < 1.3 && r < .2 && this.grab(p)) return [0, 0, false];
          if (d > 1.1 && d < 3.4 && p.slideCd <= 0 && r > 1 - lv.tackle) { const t = .24; this.startSlide(p, b.x + b.vx * t - me.x, b.z + b.vz * t - me.z); return [0, 0, false]; }
        }
        if (p.bite > 0) { const r = this.to(p, b.x + b.vx * .18, b.z + b.vz * .18, .05); return [r[0], r[1], d > 1.5]; }
        // entre le ballon et le but, de face, a bonne distance : on laisse jouer et on recule avec lui
        const gap = since < calm ? lv.gap : danger ? 1.35 : 1.9, tx = b.x + b.vx * .3 + gx / l * gap, tz = b.z + b.vz * .3 + gg / l * gap, r = this.to(p, tx, tz, .12); if (d < 5.5) p.face = Math.atan2(b.x - me.x, b.z - me.z); return [r[0], r[1], r[2] > (d < 7 ? 2.4 : 1.6)];
      }
      const r = this.to(p, p.ix, p.iz, .05); return [r[0] * 1.5, r[1] * 1.5, r[2] > 1.5];
    }
    return ours || (!foe && this.lastTeam === p.team) ? this.support(p, s, gz) : this.defend(p, s, gz, foe ? o : null, ch && ch.p);
  }
  move(p, t, stop, far) { const r = this.to(p, t[0], t[1], stop); if (r[2] < 2.2) p.face = Math.atan2(this.ball.x - p.c.x, this.ball.z - p.c.z); return [r[0], r[1], r[2] > far]; }
  // En possession. Defenseurs : en ligne derriere, jamais plus haut que le rond central. Milieu : solution courte. Attaquants : devant, avec des appels.
  support(p, s, gz) {
    const b = this.ball, o = this.owner || this.receiver, bx = o ? o.c.x : b.x, bz = (o ? o.c.z : b.z) * s, c = p.c, zc = c.z * s, G = L / 2, role = p.idx, deep = G - bz, wingBall = Math.abs(bx) > W / 2 - 12 && deep < 22; p.run = Math.max(0, p.run - 1 / 60); p.app = Math.max(0, (p.app || 0) - 1 / 60);
    const foes = this.players.filter(q => q.team !== p.team && q.stun <= 0 && !q.keeper), line = Math.max(...foes.map(q => q.c.z * s), 0);
    if (role < 2) { // attaquants
      const sd = role ? -1 : 1, other = this.players.find(q => q.team === p.team && q.idx === 1 - role && !q.keeper), side = other && other !== o ? (c.x > other.c.x ? 1 : -1) : bx > 0 ? -1 : 1;
      if (o && o !== p && p.app <= 0 && this.clock > (p.appT || 0) && Math.random() < .03 && deep > 8) { // appel de balle : en profondeur, en diagonale ou en decrochage
        const r = Math.random(), far = Math.min(G - 5, Math.max(line, bz) + rnd(5, 9)); p.appT = this.clock + rnd(2.6, 5); if (r < .62) { p.spot = { x: clamp(c.x + (r < .3 ? -Math.sign(c.x || 1) * rnd(5, 10) : Math.sign(c.x || side) * rnd(0, 5)), -W / 2 + 3, W / 2 - 3), z: s * far, t: this.clock + 1.9 }; p.app = 1.9; } else { const k = hyp(bx - c.x, bz - zc) || 1; p.spot = { x: c.x + (bx - c.x) / k * 5, z: s * (zc + (bz - zc) / k * 5), t: this.clock + 1.1 }; p.app = 1.1; } if (o.human || Math.random() < .4) { p.callT = 1; this.ev({ t: 'call', p }); }
      } else if (!p.spot || this.clock > p.spot.t) {
        if (wingBall && o !== p) { const near = other && other !== o ? Math.abs(c.x - bx) < Math.abs(other.c.x - bx) : Math.random() < .5; p.spot = { x: Math.sign(bx) * (near ? rnd(.5, 2.4) : -rnd(2, 4.5)), z: s * (G - (near ? rnd(3.6, 5.5) : rnd(4.5, 7))), t: this.clock + rnd(.5, .9) }; }
        else this.seek(p, s, clamp(side * (deep < 40 && deep > 15 && (bx * side > -3 || other === o) ? 15 : 8), -W / 2 + 4, W / 2 - 4), clamp(Math.min(bz + 13, line + 1.5), 5, G - 6), 6, 5, bx, bz * s, .13);
      }
    } else if (role === 2) { if (!p.spot || this.clock > p.spot.t) { if (wingBall) p.spot = { x: -Math.sign(bx) * rnd(0, 3), z: s * (G - rnd(11, 14)), t: this.clock + rnd(.7, 1.1) }; else this.seek(p, s, bx * .45, clamp(bz + (bz < -14 ? 9 : bz > 4 ? -3 : 3), -20, G - 13), 8, 4.5, bx, bz * s, .02); } }
    else { const l = role === 3 ? 1 : -1, w = bz < -16 ? 15 : 9; if (!p.spot || this.clock > p.spot.t) this.seek(p, s, clamp(l * w + bx * .22, -W / 2 + 3, W / 2 - 3), clamp(bz - (bz < -12 ? 2 : 14), -G + 7, -1.5), 3, 2, bx, bz * s, 0); }
    if (o && o.human && role && this.clock > (p.ct || 0) && this.margin(o, p, c.x, c.z) > .35 && (c.z * s - bz) > -6) { p.ct = this.clock + rnd(4, 7); p.callT = 1.1; this.ev({ t: 'call', p }); }
    return this.move(p, [p.spot.x, p.spot.z], .5, p.app > 0 || p.run > 0 ? .8 : role >= 3 ? 5 : 3.2);
  }
  // cherche autour d'un point l'endroit ou il est libre, avec une ligne de passe ouverte
  seek(p, s, ax, az, rx, rz, bx, bz, fw) {
    const c = p.c, foes = this.players.filter(q => q.team !== p.team && q.stun <= 0), same = this.players.filter(q => q.team === p.team && q !== p && !q.keeper); let V = -99, X = ax, Z = az * s;
    for (let i = 0; i < 14; i++) { const x = i ? clamp(ax + rnd(-rx, rx), -W / 2 + 1.8, W / 2 - 1.8) : p.spot ? p.spot.x : c.x, zz = i ? az + rnd(-rz, rz) : clamp((p.spot ? p.spot.z : c.z) * s, az - rz, az + rz), z = zz * s; let op = 9, sm = 12; for (const q of foes) op = Math.min(op, hyp(q.c.x + q.c.vx * .4 - x, q.c.z + q.c.vz * .4 - z)); for (const q of same) sm = Math.min(sm, hyp((q.spot && !q.human ? q.spot.x : q.c.x) - x, (q.spot && !q.human ? q.spot.z : q.c.z) - z)); const d = hyp(x - bx, z - bz), v = Math.min(op, 6) * .5 + Math.min(2.4, this.lane(bx, bz, x, z, p.team)) * .8 + Math.min(sm, 9) * .3 - Math.max(0, d - 22) * .12 - hyp(x - c.x, z - c.z) * .05 + zz * fw + (i ? 0 : .4); if (v > V) { V = v; X = x; Z = z; } }
    p.spot = { x: X, z: Z, t: this.clock + rnd(.6, 1.1) };
  }
  // Sans ballon. Les deux defenseurs gardent l'axe et prennent les attaquants, le milieu coupe les lignes, les attaquants restent devant.
  defend(p, s, gz, o, press) {
    const b = this.ball, G = L / 2, bx = b.x, bz = b.z * s, role = p.idx, own = -gz, c = p.c; p.spot = null; p.app = 0;
    if (role < 2) { // un attaquant revient couper la passe vers l'axe, l'autre reste devant pour la contre-attaque
      const other = this.players.find(q => q.team === p.team && q.idx === 1 - role && !q.keeper), sd = other && other.c.x < c.x ? 1 : -1, low = !other || other === press || hyp(c.x - bx, c.z - b.z) < hyp(other.c.x - bx, other.c.z - b.z);
      return low && press !== p ? this.move(p, [clamp(bx * .55 + sd * 2.5, -W / 2 + 4, W / 2 - 4), s * clamp(bz + 4, -16, 12)], 1, 4) : this.move(p, [clamp(sd * 7 + bx * .35, -W / 2 + 4, W / 2 - 4), s * clamp(bz + 13, -6, 16)], 1, 5); }
    const foes = this.players.filter(q => q.team !== p.team && !q.keeper && q !== o && q.stun <= 0).sort((x, y) => (x.c.z - y.c.z) * s), l = hyp(bx, G + bz) || 1;
    if (role === 2) { const k = Math.min(press && press.idx !== 2 ? 5.5 : 3.6, l * .35); return this.move(p, [bx - bx / l * k, s * Math.max(-G + 6, bz - (G + bz) / l * k)], .5, 2.4); }
    // defenseurs
    const D = this.players.filter(q => q.team === p.team && !q.keeper && q.idx >= 3 && !q.human && q !== press && q.stun <= 0), alone = D.length < 2, free = !press || hyp(press.c.x - bx, press.c.z - b.z) > 4, ln = clamp(bz - (free ? 12 : 9), -G + 5, -3), mark = foes.filter(q => q.c.z * s < 4).slice(0, 2).sort((x, y) => x.c.x - y.c.x), mineFirst = alone || D[0] === p === (D[0].c.x < D[1].c.x), q = mark.length > 1 ? mark[mineFirst ? 0 : 1] : mark[0];
    if (alone || !q) { const k = Math.min(9, l * .5); return this.move(p, [bx - bx / l * k + (q ? (q.c.x - bx) * .25 : (role === 3 ? 3 : -3)), s * Math.max(-G + 3, Math.min(ln, bz - (G + bz) / l * k))], .4, 2.2); }
    const gx = -q.c.x, g = -G - q.c.z * s, d = hyp(gx, g) || 1, bd = hyp(q.c.x - bx, q.c.z * s - bz), k = clamp(bd * .17, 1.1, 4.4), x = q.c.x + gx / d * k + (bx - q.c.x) * .1, z = Math.max(-G + 2.5, Math.min(q.c.z * s + g / d * k, -1)), zx = bx * .42 + (mineFirst ? -1 : 1) * 5, t = clamp((-q.c.z * s + 2) / 20 + (bd < 9 ? .35 : 0), .15, 1); // loin du but : en bloc, decale vers le ballon ; pres du but : sur l'homme
    return this.move(p, [lerp(zx, x, t), s * lerp(Math.min(ln, z + 3), z, t)], .4, 2);
  }
  // Arbitre : toujours en retard, vite essouffle, et des cartons tres personnels
  refAI(p, dt) {
    const b = this.ball, c = p.c; p.face = Math.atan2(b.x - c.x, b.z - c.z); if (p.card > 0) { p.face = p.cf; return [0, 0, false]; }
    if (this.state !== 'play' && this.state !== 'foul') return [0, 0, false];
    const f = this.foul; if (f) { f.t -= dt; const q = f.by, d = hyp(q.c.x - c.x, q.c.z - c.z); if (d < 2 || f.t <= 0) { this.foul = null; p.card = 1.9; p.cf = Math.atan2(q.c.x - c.x, q.c.z - c.z); p.cc = Math.random() * 4 | 0; this.ev({ t: 'card', c: p.cc, by: q }); return [0, 0, false]; } const r = this.to(p, q.c.x, q.c.z, 1); p.face = null; return [r[0] * 1.5, r[1] * 1.5, true]; }
    p.falseT -= dt; if (p.falseT <= 0) { p.falseT = rnd(22, 40); this.ev({ t: 'oops' }); }
    if (p.puff > 0) { p.puff -= dt; return [0, 0, false]; } const sp = hyp(c.vx, c.vz); p.run2 = (p.run2 || 0) + (sp > 4 ? dt : -dt * .4); if (p.run2 > 7) { p.run2 = 0; p.puff = 2.6; this.ev({ t: 'puff' }); }
    p.next -= dt; if (p.next <= 0) { p.next = rnd(.5, 1); const sd = c.x > b.x ? 1 : -1; p.tg = [clamp(b.x + sd * 5.5, -W / 2 + 2, W / 2 - 2), clamp(b.z - Math.sign(b.z || 1) * 3, -L / 2 + 6, L / 2 - 6)]; }
    const r = this.to(p, p.tg[0], p.tg[1], 1); if (r[2] > 3) p.face = null; return [r[0] * .9, r[1] * .9, r[2] > 9];
  }
  keeperAI(p, dt) {
    const b = this.ball, s = p.team ? -1 : 1, gz = -s * L / 2, c = p.c, lv = p.team ? this.level : LEVELS.normal; p.face = Math.atan2(b.x - c.x, b.z - c.z);
    if (b.holder === p) {
      p.face = s > 0 ? 0 : Math.PI; p.hold -= dt; if (p.hold > 0 || !p.ok) { const r = this.to(p, c.x * .6, gz + s * 2.2, .3); return [r[0] * .6, r[1] * .6, false]; }
      b.holder = null; p.hold = 0; let q = null, bs = -99; for (const m of this.players) if (m.team === p.team && m !== p && m.stun <= 0) { let op = 9; for (const r of this.players) if (r.team !== p.team) op = Math.min(op, hyp(r.c.x - m.c.x, r.c.z - m.c.z)); const sc = Math.min(op, 6) + (m.human ? 2 : 0) - hyp(m.c.x - c.x, m.c.z - c.z) * .08; if (sc > bs) { bs = sc; q = m; } }
      const k = q ? this.passTo(p, q, this.lane(b.x, b.z, q.c.x, q.c.z, p.team) < 1.2 || hyp(q.c.x - c.x, q.c.z - c.z) > 13) : { tx: rnd(-6, 6), ty: 1, tz: gz + s * 18, speed: 17, kind: 'pass' }; p.m = 1; b.x = c.x + Math.sin(p.h) * .6; b.z = c.z + Math.cos(p.h) * .6; b.y = .5; p.noBall = .5; this.startKick(p, k); return [0, 0, false];
    }
    if (this.ramasse(p)) return [0, 0, false];
    if (this.owner === p && p.ok && !p.kick) { const q = this.players.filter(m => m.team === p.team && m !== p).sort((a, d) => hyp(a.c.x - c.x, a.c.z - c.z) - hyp(d.c.x - c.x, d.c.z - c.z))[0]; this.startKick(p, q ? this.passTo(p, q, true) : { tx: rnd(-6, 6), ty: 1, tz: gz + s * 18, speed: 17, kind: 'pass' }); return [0, 0, false]; }
    const vz = -b.vz * s, away = (b.z - gz) * s; // vz > 0 : vers le but
    if (vz > 5.5 && away > 0 && !(this.owner && this.owner.ok && hyp(b.x - this.owner.c.x, b.z - this.owner.c.z) < .8)) {
      let i = 0; const plane = (c.z - gz) * s + .15; while (i < this.path.length - 1 && (this.path[i][2] - gz) * s > plane) i++; const q = this.path[i], r = this.path[Math.max(0, i - 1)], za = (r[2] - gz) * s, zb = (q[2] - gz) * s, f = za > zb ? clamp((za - plane) / (za - zb), 0, 1) : 1, x = lerp(r[0], q[0], f), y = lerp(r[1], q[1], f), t = Math.max(.02, (i - 1 + f) * .1);
      if (Math.abs(x) < GW + .5 && y < GH + .5 && t < 1.2) {
        p.react += dt; if (p.react < lv.react * (1 - .35 * p.f.ref) * (p.out ? 1.5 : 1)) return [0, 0, false];
        const dx = x - c.x, sh = Math.sin(p.h), ch = Math.cos(p.h), side = dx * ch > 0 ? 1 : -1, ad = Math.abs(dx);
        if (ad < .3) { if (y > 1.5 && t < .45) { p.jump = .5; p.air = .5; for (let k = 0; k < N; k++) p.v[k * 3 + 1] += clamp((y - 1.7) / t + 3, 1.5, 4.2); p.react = -1; } return [clamp(dx * 3, -1, 1), 0, false]; }
        if (y < .5 && ad < .9 && t < .3 && p.ok && Math.random() < .7) { p.dive = { t: 0, s: dx * ch > 0 ? 1 : -1, k: 'jambe', dur: .5 }; p.react = -1; this.ev({ t: 'dive' }); return [0, 0, false]; }
        if (t < .24 + ad * .24 && p.ok) {
          const reach = .75, vx = clamp((ad - reach * .7) / t, 1.6, lv.dive * (1 + .16 * p.f.plo)) * Math.sign(dx), vy = clamp((y - .7) / t * .6 + .5 * G * t, 1.5, 4.5); p.h = s > 0 ? 0 : Math.PI; const sd = dx * Math.cos(p.h) > 0 ? 1 : -1; const k = y < .55 ? 'ras' : ad > 1.25 && Math.random() < .62 ? 'envol' : 'claquette'; p.dive = { t: 0, s: sd, k, dur: clamp(t + .35, .5, .85), ang: k === 'ras' ? 1.52 : k === 'envol' ? clamp(1.62 - y * .2, 1.15, 1.5) : clamp(1.5 - y * .42, .7, 1.2) }; p.react = -1; for (let k = 0; k < N; k++) { p.v[k * 3] += vx - c.vx; p.v[k * 3 + 1] += vy; } this.ev({ t: 'dive' }); return [0, 0, false];
        }
        return [clamp(dx * 2.5, -1, 1), 0, ad > 1];
      }
    } else p.react = 0;
    // grande sortie : il fonce et plonge sur le ballon, quitte a tout renverser
    if (p.so) {
      p.so.t += dt; const tx = b.x + b.vx * .22, tz = b.z + b.vz * .22, dx = tx - c.x, dz = tz - c.z, d = hyp(dx, dz) || 1; if (p.so.t > 2.6 || this.owner?.team === p.team || away < 0 || away > 21) { p.so = null; p.soCd = 6; }
      else { if (d < 3.7 && p.ok && b.y < 2.6) { const sd = dx * Math.cos(s > 0 ? 0 : Math.PI) > 0 ? 1 : -1, v = 6.6 + 1.2 * p.f.plo + rnd(1.2); p.so = null; p.soCd = 9; p.h = Math.atan2(-dz * sd, dx * sd); p.dive = { t: 0, s: sd, k: 'envol', ang: 1.5, sup: 1 }; for (let k = 0; k < N; k++) { p.v[k * 3] += dx / d * v - c.vx; p.v[k * 3 + 1] += 2.1 + b.y * .6; p.v[k * 3 + 2] += dz / d * v - c.vz; } this.ev({ t: 'dive', sup: 1, p }); return [0, 0, false]; } p.face = null; return [dx / d, dz / d, true]; }
    } else if (!(p.soCd > 0) && p.ok && away > 3.5 && away < 17 && Math.abs(b.x) < 13) {
      const iz = (p.iz - gz) * s, fe = Math.min(...this.players.filter(q => q.team !== p.team && q.stun <= 0).map(q => q.eta), 9), o = this.owner; if (!o && iz < 14 && iz > 1 && p.eta < fe + .55 && this.clock - (this.recT || -9) > .15 && vz > -1 && Math.random() < 5 * dt || o && o.team !== p.team && away < 13 && Math.random() < .16 * dt) p.so = { t: 0 };
    }
    // un attaquant approche de la surface : il sort a fond et ferme l'angle
    const at = this.owner; if (at && at.team !== p.team && at.ok && away > -.2 && p.ok) {
      const dx = b.x - c.x, dz = b.z - c.z, d = hyp(dx, dz), ad = hyp(at.c.x, at.c.z - gz), close = this.players.some(q => q.team === p.team && !q.keeper && q.stun <= 0 && hyp(q.c.x - at.c.x, q.c.z - at.c.z) < 1.9 && (at.c.z - q.c.z) * s > -.3), toG = -(at.c.vz * s) > .8 || ad < 8;
      p.rush = (p.rush || 0) + dt; const go = !at.kick && Math.abs(b.x) < 10 && (ad < (close ? 7.5 : 12.5) && toG || p.out && ad < 16); if (go && !p.out) this.ev({ t: 'out1', p }); p.out = go;
      if (go) { const ba = hyp(b.x - at.c.x, b.z - at.c.z); if (d < (ba > .75 ? 3 : 2.2) && d > .6 && p.rush > lv.react * .8) { p.rush = -1; p.out = false; const sd = dx * Math.cos(s > 0 ? 0 : Math.PI) > 0 ? 1 : -1, cr = ba < .6 && Math.random() < .4, v = cr ? 2.6 : 5.4; p.h = cr ? Math.atan2(dx, dz) : Math.atan2(-dz * sd, dx * sd); p.dive = { t: 0, s: sd, k: cr ? 'croix' : 'ras', ang: 1.5, dur: .6 }; for (let k = 0; k < N; k++) { p.v[k * 3] += dx / d * v - c.vx; p.v[k * 3 + 1] += cr ? .2 : 1; p.v[k * 3 + 2] += dz / d * v - c.vz; } this.ev({ t: 'dive', p }); return [0, 0, false]; }
        const gl = hyp(b.x, b.z - gz) || 1, k = Math.min(.8, d * .1), tx = b.x - b.x / gl * k + b.vx * .12 - c.x, tz = b.z - (b.z - gz) / gl * k + b.vz * .12 - c.z, l = hyp(tx, tz) || 1; return [tx / l, tz / l, d > 2.4]; }
    } else { p.rush = Math.max(0, p.rush || 0); p.out = false; }
    // sortie sur ballon proche et libre
    const foe = this.players.some(q => q.team !== p.team && q.eta < p.eta - .1); if (away < 7 && away > 0 && Math.abs(b.x) < 6 && !foe && this.owner?.team !== p.team) { const r = this.to(p, p.ix, p.iz, .05); return [r[0] * 1.4, r[1] * 1.4, true]; }
    const d = hyp(b.x, b.z - gz) || 1, out = clamp(d * .16, .6, 2.6), r = this.to(p, clamp(b.x / d * out * 1.1, -GW + .4, GW - .4), gz + s * Math.max(.5, (b.z - gz) * s / d * out), .12); return [r[0], r[1], r[2] > 2.5];
  }
}
