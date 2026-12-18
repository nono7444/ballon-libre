// Filets : un vrai tissu de points relies, qui pousse le ballon autant que le ballon le pousse.
import { GW, GH, GD, L, BR } from './sim.js';
const hyp = Math.hypot, lerp = (a, b, t) => a + (b - a) * t;
const RESTED = [];
class Sheet {
  constructor(nx, ny, f, pin, sl = 1.17) {
    this.nx = nx; this.ny = ny; const n = this.n = nx * ny; this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.pin = new Uint8Array(n); const l = [], d = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; this.r.set(f(i / (nx - 1), j / (ny - 1)), k * 3); this.pin[k] = pin(i, j, nx, ny) ? 1 : 0; }
    const len = (a, b) => hyp(this.r[a * 3] - this.r[b * 3], this.r[a * 3 + 1] - this.r[b * 3 + 1], this.r[a * 3 + 2] - this.r[b * 3 + 2]); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i) { l.push(k, k - 1); d.push(len(k, k - 1) * sl); } if (j) { l.push(k, k - nx); d.push(len(k, k - nx) * sl); } }
    this.l = new Uint16Array(l); this.d = new Float32Array(d); this.x.set(this.r); this.o.set(this.r);
  }
  // h : pas de temps ; b : ballon ; S : spheres (corps des joueurs) ; rend true si le ballon touche
  step(h, b, S, wx, wz, damp) {
    const { x, o, pin, l, d, n } = this, g = 5.2 * h * h, R = .172, WN = 1 / .012, WB = 1 / .43, kn = WN / (WN + WB), kb = WB / (WN + WB); let hit = 0, px = 0, py = 0, pz = 0;
    for (let k = 0; k < n; k++) { if (pin[k]) continue; const i = k * 3, a = x[i], c = x[i + 1], e = x[i + 2]; x[i] += (a - o[i]) * damp + wx * h * h; x[i + 1] += (c - o[i + 1]) * damp - g; x[i + 2] += (e - o[i + 2]) * damp + wz * h * h; o[i] = a; o[i + 1] = c; o[i + 2] = e; if (x[i + 1] < .015) x[i + 1] = .015; }
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < d.length; i++) { const a = l[i * 2], c = l[i * 2 + 1], A = a * 3, D = c * 3, dx = x[D] - x[A], dy = x[D + 1] - x[A + 1], dz = x[D + 2] - x[A + 2], q = Math.sqrt(dx * dx + dy * dy + dz * dz); if (q <= d[i]) continue; const wa = 1 - pin[a], wb = 1 - pin[c], w = wa + wb; if (!w) continue; const f = (q - d[i]) / q / w; x[A] += dx * f * wa; x[A + 1] += dy * f * wa; x[A + 2] += dz * f * wa; x[D] -= dx * f * wb; x[D + 1] -= dy * f * wb; x[D + 2] -= dz * f * wb; }
      if (b) for (let k = 0; k < n; k++) { const i = k * 3, dx = x[i] - b.x, dy = x[i + 1] - b.y, dz = x[i + 2] - b.z, q2 = dx * dx + dy * dy + dz * dz; if (q2 > R * R || q2 < 1e-8) continue; const q = Math.sqrt(q2), f = (R - q) / q, a = pin[k] ? 0 : kn, e = pin[k] ? .25 : kb; x[i] += dx * f * a; x[i + 1] += dy * f * a; x[i + 2] += dz * f * a; b.x -= dx * f * e; b.y -= dy * f * e; b.z -= dz * f * e; px -= dx * f * e; py -= dy * f * e; pz -= dz * f * e; hit = 1; }
    }
    for (const s of S) for (let k = 0; k < n; k++) { if (pin[k]) continue; const i = k * 3, dx = x[i] - s[0], dy = x[i + 1] - s[1], dz = x[i + 2] - s[2], q2 = dx * dx + dy * dy + dz * dz; if (q2 < s[3] * s[3] && q2 > 1e-8) { const f = s[3] / Math.sqrt(q2); x[i] = s[0] + dx * f; x[i + 1] = s[1] + dy * f; x[i + 2] = s[2] + dz * f; } }
    if (hit) { b.vx += px / h; b.vy += py / h; b.vz += pz / h; const q = 1 - 1.5 * h; b.vx *= q; b.vz *= q; b.vy *= 1 - h; } return hit;
  }
}
export class Nets {
  constructor() { const edge = (i, j, nx, ny) => !i || !j || i === nx - 1 || j === ny - 1, dos = (i, j, nx, ny) => !j || (i === 0 || i === nx - 1) && j % 3 === 0 || j === ny - 1 && i % 6 === 0, cote = (i, j, nx, ny) => !i || j === ny - 1 || i === nx - 1 && j % 2 === 0 || !j && i % 5 === 0; this.g = [-1, 1].map(s => { const z = s * L / 2, b = z + s * GD, t = z + s * .95; return { s, aw: 0, sh: [new Sheet(37, 23, (i, j) => { const X = lerp(-GW, GW, i); return j < .28 ? [X, GH, lerp(z, t, j / .28)] : [X, lerp(GH, .02, (j - .28) / .72), lerp(t, b, (j - .28) / .72)]; }, dos, 1.16), ...[-GW, GW].map(x => new Sheet(12, 15, (i, j) => [x, lerp(.02, GH, j), lerp(z, lerp(b, t, j), i)], cote, 1.12))] }; }); this.g.forEach((g, a) => g.sh.forEach((s, b) => { const k = a * 3 + b; if (!RESTED[k]) { for (let i = 0; i < 300; i++) s.step(1 / 120, null, [], 0, 0, .96); RESTED[k] = s.x.slice(); } s.x.set(RESTED[k]); s.o.set(RESTED[k]); })); this.v = 1; }
  step(h, ball, all, wx, wz) {
    let hit = 0; for (const g of this.g) { const az = ball.z * g.s - L / 2, near = az > -.25 && az < GD + 1.2 && Math.abs(ball.x) < GW + .6 && ball.y < GH + .4 && !ball.holder && hyp(ball.vx, ball.vy, ball.vz) > .25, S = [];
      for (const p of all) if (p.c.z * g.s > L / 2 - .9 && Math.abs(p.c.x) < GW + 1) for (const i of [0, 1, 4, 5, 6, 7, 8, 11, 12, 13, 14]) if (p.x[i * 3 + 2] * g.s > L / 2 + .1) S.push([p.x[i * 3], p.x[i * 3 + 1], p.x[i * 3 + 2], i < 2 || i === 8 ? .19 : .11]);
      if (near) g.aw = 9; else if (S.length) g.aw = Math.max(g.aw, 2); if ((g.aw -= h) <= 0) continue; for (const s of g.sh) hit |= s.step(h, near ? ball : null, S, wx, wz, .9978); this.v++; } return hit;
  }
}
