/* A small crowd simulation. Everyone walks to their goals and looks a few seconds ahead:
   when a collision is coming, they slow down or change direction before it happens.
   The force falls with the time to collision (Karamouzas, Skinner and Guy, 2014). */
import { dice, clamp } from "./kit.js";
const RATE = 20, SUB = 2;

/* list: { at: [x, z], go: [[x, z, wait, lookX, lookZ], ...], v: speed, r: radius, with: index of a friend, side: metres, care: 1, join: [friend, from second, to second] }
   rocks: [x, z, radius, members] of things that do not move; the members may stand inside */
export function crowd(len, list, rocks = [], seed = 5) {
  const n = Math.round(len * RATE), rnd = dice(seed), dt = 1 / RATE / SUB;
  const A = list.map((a, i) => ({ v: 1.35, r: .27, care: 1, side: .75, rest: 0, seen: [0, 1], own: a.with, aim: a.at, ...a, i, x: a.at[0], z: a.at[1], vx: 0, vz: 0, k: 0, hx: 0, hz: 1, feel: 0 }));
  A.forEach(a => { if (a.go && !a.rest) { const d = Math.hypot(a.go[0][0] - a.x, a.go[0][1] - a.z) || 1; if (d > .6) { a.vx = (a.go[0][0] - a.x) / d * a.v; a.vz = (a.go[0][1] - a.z) / d * a.v; a.hx = a.vx / a.v; a.hz = a.vz / a.v; } } });
  const out = A.map(() => ({ n, len, x: new Float32Array(n), z: new Float32Array(n), press: new Float32Array(n), face: [], aim: [], cut: 0 }));
  for (let i = 0; i < n; i++) {
    A.forEach((a, j) => { out[j].x[i] = a.x; out[j].z[i] = a.z; out[j].press[i] = a.feel; out[j].face.push(a.seen); out[j].aim.push(a.aim); if (a.join) a.with = i / RATE >= a.join[1] && i / RATE < a.join[2] ? a.join[0] : a.own; });
    for (let s = 0; s < SUB; s++) {
      for (const a of A) {
        let gx = 0, gz = 0;                                              /* wished velocity */
        if (a.with !== undefined) {                                      /* stay beside the friend */
          const b = A[a.with], fast = Math.hypot(b.vx, b.vz), tx = b.x - b.hz * a.side - b.hx * .05, tz = b.z + b.hx * a.side - b.hz * .05; gx = b.vx + (tx - a.x) * 1.3; gz = b.vz + (tz - a.z) * 1.3; const l = Math.hypot(gx, gz), m = Math.max(.5, b.v * 1.35); if (l > m) { gx *= m / l; gz *= m / l; } if (fast < .25 && Math.hypot(tx - a.x, tz - a.z) < .35) gx = gz = 0; a.seen = [b.x, b.z];
        } else if (a.go) {
          if (a.rest > 0) a.rest -= dt; else { const g = a.go[a.k % a.go.length]; a.aim = g; const dx = g[0] - a.x, dz = g[1] - a.z, d = Math.hypot(dx, dz), stop = g[2] > 0; if (d < (stop ? .22 : 1)) { a.k++; a.rest = g[2] || 0; if (g[3] !== undefined) a.seen = [g[3], g[4]]; } else { const v = a.v * (stop ? clamp(d / 1.1, .25, 1) : 1); gx = dx / d * v; gz = dz / d * v; } }
        }
        let fx = (gx - a.vx) / .42, fz = (gz - a.vz) / .42, feel = 0; const still = a.rest > 0 || (!a.go && a.with === undefined);
        const meet = (bx, bz, bvx, bvz, br, pal, soft) => {
          const wx = bx - a.x, wz = bz - a.z, R = a.r + br, d = Math.hypot(wx, wz) || .01; if (d > 9) return;
          const near = R + (pal ? .06 : .24); if (d < near) { const p = (near - d) * (pal ? 9 : 16); fx -= wx / d * p; fz -= wz / d * p; feel = Math.max(feel, pal ? 0 : .5); }
          if (pal || still) return; const vx = a.vx - bvx, vz = a.vz - bvz, q = vx * vx + vz * vz, b = wx * vx + wz * vz, c = wx * wx + wz * wz - (R + .16) ** 2, D = b * b - q * c; if (c <= 0 || D <= 0 || q < .01 || b <= 0) return;
          const tau = (b - Math.sqrt(D)) / q; if (tau <= 0 || tau > 5) return; const e = 2.1 * Math.exp(-tau / 2.6) / (tau + .12) * soft, px = wx - vx * tau, pz = wz - vz * tau, l = Math.hypot(px, pz) || 1; let nx = -px / l, nz = -pz / l;
          const head = Math.hypot(a.vx, a.vz) || 1, sx = -a.vz / head, sz = a.vx / head, across = nx * sx + nz * sz; if (Math.abs(across) < .35) { nx += sx * .45; nz += sz * .45; }      /* nearly head-on: step to the right */
          fx += nx * e; fz += nz * e; feel = Math.max(feel, Math.exp(-tau / 1.8));
        };
        for (const b of A) if (b !== a) { const pal = a.with === b.i || b.with === a.i || (a.with !== undefined && a.with === b.with); meet(b.x, b.z, b.vx, b.vz, b.r, pal, a.care); }
        for (const [x, z, r, members] of rocks) if (!members?.includes(a.i)) meet(x, z, 0, 0, r, false, 1.1);
        const f = Math.hypot(fx, fz), F = 7 * a.care; if (f > F) { fx *= F / f; fz *= F / f; } a.fx = fx + (rnd() - .5) * .5; a.fz = fz + (rnd() - .5) * .5; a.feel += (feel - a.feel) * dt * 4;
      }
      for (const a of A) { a.vx += a.fx * dt; a.vz += a.fz * dt; const v = Math.hypot(a.vx, a.vz), m = (a.with === undefined ? a.v : A[a.with].v) * 1.35; if (v > m) { a.vx *= m / v; a.vz *= m / v; } a.x += a.vx * dt; a.z += a.vz * dt; if (v > .3) { a.hx = a.vx / v; a.hz = a.vz / v; } }
    }
  }
  out.forEach((p, j) => { p.r = A[j].r; p.pal = list[j].join ? list[j].join[0] : list[j].with; p.goal = t => p.aim[Math.min(n - 1, Math.max(0, Math.round(t * RATE)))]; p.look = t => p.face[Math.min(n - 1, Math.max(0, Math.round(t * RATE)))]; }); return out;
}
/* smallest free space between two agents, for testing */
export function clearance(ps) {
  let best = [9, 0, 0, 0]; for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) if (ps[a].pal !== b && ps[b].pal !== a) for (let i = 0; i < ps[a].n; i++) { const d = Math.hypot(ps[a].x[i] - ps[b].x[i], ps[a].z[i] - ps[b].z[i]) - (ps[a].r || .27) - (ps[b].r || .27); if (d < best[0]) best = [+d.toFixed(2), a, b, +(i / RATE).toFixed(1)]; } return best;
}
/* smallest gap in metres between a car body (2 by 4.4 m) and a person, for testing */
export function carGap(cars, ps) {
  let best = [9]; cars.forEach((c, a) => ps.forEach((p, b) => { for (let i = 0; i < p.n; i++) { if (Math.abs(c.x[i]) > 30 || Math.abs(c.z[i]) > 30) continue; const x = p.x[i] - c.x[i], z = p.z[i] - c.z[i], f = Math.max(0, Math.abs(x * c.hx[i] + z * c.hz[i]) - 2.2), s = Math.max(0, Math.abs(x * c.hz[i] - z * c.hx[i]) - 1), d = Math.hypot(f, s) - (p.r || .27); if (d < best[0]) best = [+d.toFixed(2), a, b, +(i / RATE).toFixed(1)]; } })); return best;
}
