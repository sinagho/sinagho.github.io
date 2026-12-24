/* Team sports: two attacks of twelve seconds. The players dribble, screen, pass, shoot and guard with their hands and knees.
   PLAYS holds the walks of the five attackers as [second, x, z]; the ball follows BALL. */
import * as T from "three";
import { load, path, keepApart, finish, at, clamp, ease, mix, dice, Person, mat, add, box, ground } from "./kit.js";
import { room } from "./worlds.js";

const HALF = 12, RIM = 12.42;
/* 0 point guard, 1 and 2 wings, 3 and 4 big men; the attack goes to the right */
const PLAYS = [[
  [[0, -9.5, .5], [1, -5.4, -.6], [2, -.6, .4], [3, 4, 1], [3.6, 5, .1], [4.2, 5.2, 1.7], [4.9, 7.4, 3.9], [5.5, 7.9, 4.7], [6.6, 5, 5], [8, 3.2, 2.2], [10, 1, 1.4]],
  [[0, -7, 5], [1.2, -1.6, 6], [2.4, 4.6, 6.3], [3.3, 9.4, 6], [4.6, 11, 5.4], [5.6, 9.2, 1.6], [6.5, 7, -.8], [7.3, 5.8, -1.5], [9.2, 5.8, -1.5], [10, 4.6, -1.2]],
  [[0, -7.5, -5], [1.3, -1, -6], [2.6, 6, -6.4], [3.8, 10.8, -6.5], [5.9, 11.1, -6.4], [6.5, 11.1, -5.9], [7.1, 10.4, -3.6], [7.7, 9.8, -2.7], [8.8, 10.4, -2], [10, 8, -2]],
  [[0, -10, 3], [1.4, -4, 2.6], [2.8, 3, 3], [3.7, 5.7, 2.7], [4.7, 5.8, 2.6], [5.6, 9.2, 3.2], [7, 10.9, 2.7], [8.8, 11.2, 1.4], [10, 9.4, 1]],
  [[0, -10.5, -2], [1.5, -5, -2], [3, 4, -2.3], [4.2, 9.6, -2.9], [5.4, 10.7, 2.2], [6.8, 9.8, 1.8], [8.4, 11, -.9], [10, 9.4, -.6]]], [
  [[0, -9.5, -.5], [1, -5, 1], [2, 0, .5], [3, 4.8, -.4], [3.8, 5.3, -1.6], [4.6, 5.4, -1.3], [5.3, 7.6, -3.1], [6.2, 8.8, -2.6], [7, 9.9, -1], [7.7, 10, -1.7], [8.6, 9.4, -2.4], [10, 6, -2]],
  [[0, -7, -5], [1.3, -1, -6], [2.6, 6, -6.2], [3.8, 11, -6.3], [6, 10.8, -6.3], [7.2, 8, -6], [10, 4.6, -5]],
  [[0, -7.5, 5], [1.3, -1, 6], [2.6, 6.4, 6.3], [4, 11, 6.2], [5.8, 8.6, 5.4], [7.2, 6, 4], [10, 3, 3]],
  [[0, -10, -3], [1.5, -4, -2], [3, 4.4, -2], [4.3, 8, 1.3], [6.1, 8.2, 1.3], [7.2, 9.2, 3.2], [10, 8, 2.6]],
  [[0, -10.5, 2], [1.5, -5, 2], [3, 5, 2.4], [4.3, 10.8, 3], [6, 10.7, 2.8], [7.4, 11, 2.2], [8, 11.1, 1.5], [8.5, 11.7, .75], [9.3, 11.8, .9], [10, 10, 1]]]];
/* [from second, what, who, to whom] */
const BALL = [[[0, "dribble", 0], [5, "hold", 0], [5.3, "pass", 0, 2], [5.9, "hold", 2], [6.4, "dribble", 2], [7.3, "hold", 2], [7.55, "pass", 2, 1], [8.05, "hold", 1], [8.75, "shot", 1], [9.75, "drop", 1], [10.7, "dribble", 5]],
  [[0, "dribble", 0], [4.4, "hold", 0], [4.65, "pass", 0, 3], [5.15, "hold", 3], [6, "pass", 3, 0], [6.4, "dribble", 0], [7.3, "hold", 0], [7.5, "pass", 0, 4], [7.95, "hold", 4], [8.55, "lay", 4], [9.05, "drop", 4], [10.7, "dribble", 5]]];
const NAMES = { dribble: "Dribble", hold: "Looks for a pass", pass: "Pass", shot: "Shot", lay: "Layup" };

export async function sports() {
  await load("player"); const len = HALF * 2, s = room("#18242e", 34, 70, { sun: [-6, 20, 9], light: 3.2, fill: 1.0, size: 18, floor: "#c79a62" });
  const W = 34, H = 21, line = "#fdf6e8";
  const floor = ground(W, H, 60, (g, w, d) => {
    const r = dice(5), wood = ["#d9a566", "#dfae70", "#d39d5d", "#e2b478", "#d8a462"]; g.fillStyle = "#27465c"; g.fillRect(0, 0, w, d); g.save(); g.translate(3, 3); g.fillStyle = wood[0]; g.fillRect(0, 0, 28, 15);
    for (let y = 0; y < 15; y += .14) for (let x = -r() * 2; x < 28;) { const L = 1.2 + r() * 1.6; g.fillStyle = wood[Math.floor(r() * 5)]; const a = Math.max(0, x), b = Math.min(28, x + L); g.fillRect(a, y, b - a - .012, .13); x += L; }
    g.fillStyle = "#c4552f"; g.fillRect(0, 5.05, 5.8, 4.9); g.fillRect(22.2, 5.05, 5.8, 4.9); g.beginPath(); g.arc(14, 7.5, 1.8, 0, 7); g.fillStyle = "#27465c"; g.fill();
    g.strokeStyle = line; g.lineWidth = .08; g.strokeRect(0, 0, 28, 15); g.beginPath(); g.moveTo(14, 0); g.lineTo(14, 15); g.moveTo(15.8, 7.5); g.arc(14, 7.5, 1.8, 0, 7); g.stroke();
    for (const m of [0, 1]) { g.save(); if (m) { g.translate(28, 15); g.rotate(Math.PI); } g.strokeRect(0, 5.05, 5.8, 4.9); g.beginPath(); g.arc(5.8, 7.5, 1.8, -Math.PI / 2, Math.PI / 2); g.stroke(); g.beginPath(); g.moveTo(0, .9); g.lineTo(2.99, .9); g.arc(1.575, 7.5, 6.75, -1.36, 1.36); g.lineTo(0, 14.1); g.stroke(); g.beginPath(); g.arc(1.575, 7.5, 1.25, -Math.PI / 2, Math.PI / 2); g.stroke(); g.restore(); }
    g.restore();
  }, .42, "#f4efe8"); s.add(floor);
  const out = ground(90, 60, 4, (g, w, d) => { g.fillStyle = "#1f303d"; g.fillRect(0, 0, w, d); }); out.position.y = -.02; s.add(out);
  for (const m of [-1, 1]) {                                /* baskets */
    const g = new T.Group(), steel = mat("#2b3a46", .5), orange = mat("#f0592a", .5); box(g, 1.1, .5, 1.2, steel, 3.2, .25, 0); box(g, .22, 3.3, .22, steel, 3.1, 1.6, 0); const arm = box(g, 2.2, .16, .16, steel, 2.2, 3.35, 0); arm.rotation.z = -.06;
    box(g, .05, 1.07, 1.8, new T.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: .45, roughness: .1 }), 1.2, 3.45, 0); for (const [h, w, y, z] of [[.06, 1.84, 2.92, 0], [.06, 1.84, 3.99, 0], [1.1, .06, 3.45, .9], [1.1, .06, 3.45, -.9]]) box(g, .07, h, w, orange, 1.2, y, z);
    const rim = add(g, new T.TorusGeometry(.26, .025, 8, 28), orange, .86, 3.05, 0); rim.rotation.x = Math.PI / 2;
    const net = new T.Mesh(new T.CylinderGeometry(.25, .15, .45, 14, 3, true), new T.MeshBasicMaterial({ color: "#ffffff", wireframe: true, transparent: true, opacity: .6 })); net.position.set(.86, 2.82, 0); g.add(net);
    g.position.x = m * 11.56; if (m < 0) g.rotation.y = Math.PI; s.add(g);
  }
  /* stands */
  const r = dice(11), spots = []; const step = mat("#33475a"); for (let k = 0; k < 6; k++) { box(s, 38, .55, 1.15, step, 0, .28 + k * .55, -10.6 - k * 1.15, false); for (let x = -18.4; x < 18.6; x += .62) if (r() < .88) spots.push([x + r() * .12, .55 + k * .55, -10.6 - k * 1.15]); }
  const ads = ground(38, 1, 40, (g, w) => { g.fillStyle = "#e2552b"; g.fillRect(0, 0, w, 1); g.fillStyle = "#ffc24a"; for (let x = 0; x < w; x += 9.5) g.fillRect(x, 0, 4.75, 1); }); ads.rotation.x = 0; ads.position.set(0, .45, -9.7); ads.scale.y = .8; s.add(ads);
  const bodies = new T.InstancedMesh(new T.CapsuleGeometry(.2, .42, 4, 10), mat("#ffffff"), spots.length), heads = new T.InstancedMesh(new T.SphereGeometry(.13, 12, 10), mat("#ffffff"), spots.length), M = new T.Matrix4(), C = new T.Color(), DUSK = new T.Color("#2c4356");
  const wear = ["#e2552b", "#2f7fb5", "#f3e9d8", "#ffc24a", "#54707f", "#87a96b", "#c9d4da"], face = ["#e9b98f", "#c98d62", "#8a5a3b", "#f0c8a4"]; spots.forEach((p, i) => { bodies.setColorAt(i, C.set(wear[Math.floor(r() * 7)]).lerp(DUSK, .55)); heads.setColorAt(i, C.set(face[Math.floor(r() * 4)]).lerp(DUSK, .4)); }); s.add(bodies, heads);
  const n = len * 20, half = HALF * 20, raw = [0, 1].map(team => PLAYS[team].map(k => { const f = k[0], ks = [...k, [22.6, f[1] - 1.5, f[2]]]; return path(ks.map(([t, x, z]) => [t, x, z]), len, null, .3); }));
  const guards = t => (t < 6 ? 1 - ease(t, -1.9, .5) : t > 18 ? 1 - ease(t, 22.1, 24.5) : ease(t, 10.1, 12.5));      /* 1 while the first team defends */
  const ps = []; for (let team = 0; team < 2; team++) for (let k = 0; k < 5; k++) {
    const p = { n, len, cut: -1, x: new Float32Array(n), z: new Float32Array(n), r: .3 }, A = raw[team][k], B = raw[1 - team][k], sa = team ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const t = i / 20, ia = team ? (i + half) % n : i, ib = team ? i : (i + half) % n, lag = (ib - 5 + n) % n, d = team ? 1 - guards(t) : guards(t), u = ib / 20, tight = holds(1 - team, u) === k ? .17 : .27;
      const bx = mix(B.x[lag], RIM, tight), bz = mix(B.z[lag], 0, tight); p.x[i] = mix(A.x[ia] * sa, bx * -sa, d); p.z[i] = mix(A.z[ia] * sa, bz * -sa, d);
    } ps.push(p);
  }
  function holds(team, u) { let who = -1; for (const e of BALL[team]) if (e[0] <= u && u < HALF) who = e[1] === "pass" ? e[3] : e[2]; return who; }
  keepApart(ps, 1.05); keepApart(ps, .95); ps.forEach(p => finish(p));
  /* where the ball is, and what is happening to it */
  const P = (i, t) => at(ps[i], t), who = (team, k) => (k === 5 ? (1 - team) * 5 : team * 5 + k), spot = (q, f, r, y) => [q.x + q.hx * f - q.hz * r, y, q.z + q.hz * f + q.hx * r];      /* r > 0 is the right hand */
  function play(t) {
    t = (t % len + len) % len; const team = t >= HALF ? 1 : 0, u = t - team * HALF, list = BALL[team]; let k = list.length - 1; while (k && list[k][0] > u) k--; const e = list[k], end = list[k + 1]?.[0] ?? HALF, i = who(team, e[2]);
    return { team, u, what: e[1], from: e[0], end, i, to: e[3] === undefined ? -1 : who(team, e[3]), w: (u - e[0]) / (end - e[0]), next: list[k + 1], last: list[k - 1] };
  }
  const lift = (i, t) => { const b = play(t), team = i < 5 ? 0 : 1, mine = team === b.team, hop = (a, h) => { const v = (b.u - a) / .62; return v > 0 && v < 1 ? h * 4 * v * (1 - v) : 0; }, shooter = who(b.team, b.team ? 4 : 1), start = b.team ? 8.3 : 8.44; return i === shooter ? hop(start, .5) : !mine && i % 5 === shooter % 5 ? hop(start + .14, .42) : 0; };
  const inHands = (i, t, load = 0) => { const q = P(i, t); return spot(q, mix(.4, .2, load), mix(0, .06, load), mix(1.18, 2.12, load) + lift(i, t)); };
  const bounce = (i, t) => { const q = P(i, t), f = 1.65, h = Math.abs(Math.cos(Math.PI * f * t)); return spot(q, .46, .3, .13 + .8 * h); };
  const dribbleAt = (i, t, b) => { const a = bounce(i, t), h = inHands(i, t), w = Math.min(ease(b.u, b.from, b.from + .18), 1 - ease(b.u, b.end - .15, b.end)); return a.map((v, k) => mix(h[k], v, b.from === 0 ? 1 - ease(b.u, b.end - .15, b.end) : w)); };
  function ballAt(t) {
    const b = play(t), abs = u => t + (u - b.u), X = b.team ? -RIM : RIM, go = (p, q, w, up) => [mix(p[0], q[0], w), mix(p[1], q[1], w) + Math.sin(w * Math.PI) * up, mix(p[2], q[2], w)];
    if (b.what === "dribble") return dribbleAt(b.i, t, b);
    if (b.what === "hold") { const shot = b.next && (b.next[1] === "shot" || b.next[1] === "lay"); return inHands(b.i, t, shot ? ease(b.u, b.end - .5, b.end - .1) : 0); }
    if (b.what === "pass") return go(inHands(b.i, abs(b.from)), inHands(b.to, t), b.w, .22);
    if (b.what === "shot") return go(inHands(b.i, abs(b.from), 1), [X, 3.05, 0], b.w, 1.7);
    if (b.what === "lay") return go(inHands(b.i, abs(b.from), 1), [X, 3.05, 0], b.w, .55);
    const f = b.u - b.from, y = f < .72 ? 3.05 - 5.3 * f * f : .13 + .22 * Math.abs(Math.sin((f - .72) * 8)), w = ease(b.w, .55, 1), g = bounce(b.next ? who(b.team, 5) : 0, t); return [mix(X, g[0], w), mix(y, g[1], w), mix(0, g[2], w)];
  }
  /* bodies face the ball or their man unless they sprint */
  ps.forEach((p, i) => finish(p, t => { const b = play(t), team = i < 5 ? 0 : 1, q = b.team !== team ? P(b.team * 5 + i % 5, t) : null, c = ballAt(t); if (q) return [mix(q.x, c[0], .35), mix(q.z, c[2], .35)]; if (b.i === i) return [b.team ? -RIM : RIM, 0]; return [c[0], c[2]]; }, { side: [2.8, 4.4], stride: v => mix(1, 2.9, ease(v, 1, 4.8)) }));
  const men = ps.map((p, i) => new Person(i, { kind: "player", top: i < 5 ? "#ff6a35" : "#2b8fd0", legs: i < 5 ? "#ff6a35" : "#2b8fd0", size: mix(1.03, 1.12, (i % 5) / 4) })); men.forEach(w => s.add(w.o));
  const ball = add(s, new T.SphereGeometry(.125, 24, 18), mat("#e8762c", .6));
  function pose(i, t, b, c) {
    const m = men[i], q = P(i, t), team = i < 5 ? 0 : 1, y = lift(i, t), run = ease(q.v, 2.8, 4.6), S = (f, r, h, side, w) => m.reach(side, ...spot(q, f, r, h + y), w); q.y = y; m.place(q, t, 0, 0, [.25, 1, 1.1, 2.3]);
    const near = Math.hypot(c[0] - q.x, c[2] - q.z), sway = Math.sin(t * 5 + i * 1.7), shoots = (b.what === "hold" && b.next && (b.next[1] === "shot" || b.next[1] === "lay")) || b.what === "shot" || b.what === "lay";
    if (team !== b.team && b.u < 10.4) {                                                   /* defenders: low, arms wide, one hand to the ball */
      const on = b.i % 5 === i % 5 || b.to % 5 === i % 5, low = (1 - run) * (y > 0 ? 0 : 1); m.crouch((on ? .17 : .1) * low + .03, (on ? .3 : .18) * low + run * .14);
      if (y > .02) { m.reach("R", ...spot(q, .32, .12, 2.5 + y), 1); S(.3, -.4, 1.4, "L", .7); } else if (on) { S(.52, .34 + sway * .08, 1.34 + sway * .16, "R", 1 - run * .7); S(.3, -.62, 1.02 - sway * .1, "L", 1 - run * .7); } else { S(.2, .62, 1.08 + sway * .06, "R", .8 * low); S(.36, -.5, 1.12 - sway * .06, "L", .8 * low); } return;
    }
    const has = (b.what === "dribble" || b.what === "hold") && b.i === i;
    if (has && b.what === "dribble") { const w = b.from ? ease(b.u, b.from, b.from + .2) : 1; m.crouch(.13 * (1 - run * .5), .24); m.reach("R", c[0], Math.max(c[1] + .1, .74), c[2], 1); S(.34, -.42, 1.02 + sway * .05, "L", .75 * w * (1 - run * .5)); return; }
    if (has || (shoots && b.i === i)) {
      if (b.what === "hold") { const load = shoots ? ease(b.u, b.end - .75, b.end - .45) * (1 - ease(b.u, b.end - .42, b.end - .25)) : .5; m.crouch(.16 * load, .1); const g = .13; m.reach("R", c[0] - q.hz * g - q.hx * .04, c[1] - .02, c[2] + q.hx * g - q.hz * .04, 1); m.reach("L", c[0] + q.hz * g - q.hx * .04, c[1] - .02, c[2] - q.hx * g - q.hz * .04, 1); }
      else { const f = 1 - ease(b.u, b.from + .5, b.from + .95); S(.42, .1, 2.35, "R", f); S(.3, -.2, 1.95, "L", f * .8); } return;
    }
    if (b.what === "pass" && b.i === i) { const f = 1 - ease(b.w, .35, 1); S(.62, .16, 1.28, "R", f); S(.62, -.16, 1.28, "L", f); m.crouch(.06, .16 * f); return; }
    if (b.what === "pass" && b.to === i) { const f = ease(b.w, .2, .75), g = .15; m.reach("R", mix(spot(q, .5, .14, 1.25)[0], c[0], f * f) - q.hz * g * f * f, mix(1.25, c[1], f), mix(spot(q, .5, .14, 1.25)[2], c[2], f * f) + q.hx * g * f * f, f); S(.5, -.15, mix(1.25, c[1], f), "L", f); m.crouch(.08, .08); return; }
    if (b.u < 10) { m.crouch(.05 * (1 - run), .08 + run * .12); if (near < 7 && b.u > 3) { S(.36, .2, 1.12 + sway * .03, "R", .6 * (1 - run)); S(.36, -.2, 1.12 - sway * .03, "L", .6 * (1 - run)); } } else m.crouch(0, run * .16);
  }
  let cx = 4; const aimAt = t => clamp(ballAt(t)[0] * .7, -7.4, 7.4);
  return { scene: s, len, paths: ps, view: () => [[cx * .8, 7.4, 13.8], [cx, .9, -.5], 32], move: (t, dt) => { cx = mix(cx, aimAt(t), Math.min(1, dt * 1.6)); }, jump: t => { cx = aimAt(t); },
    tick(t, ink) {
      const b = play(t), c = ballAt(t); ps.forEach((p, i) => { const q = at(p, t), col = i < 5 ? "#ff7a3d" : "#38a8f0"; pose(i, t, b, c); ink.forecast(p, t, col, 1.5, { w: .2, past: .9, seed: i }); ink.disc(q.x, .02, q.z, .46, col, .9, .38); });
      ball.position.set(...c); ball.rotation.set(t * 7, 0, t * 4); const tail = []; if (b.what === "pass" || b.what === "shot" || b.what === "lay") { for (let d = 0; d < .3 && b.u - d > b.from; d += .03) tail.push(ballAt(t - d)); if (tail.length > 2) ink.band(tail, .2, .02, "#ffb066", .75, 0, true); }
      spots.forEach((p, i) => { const y = p[1] + .42 + Math.max(0, Math.sin(t * 6 + i * 1.3)) * (.05 + .2 * ease(b.u, 9.6, 9.9) * (1 - ease(b.u, 10.8, 11.8))) * ((i * 7) % 5 > 1); M.makeTranslation(p[0], y, p[2]); bodies.setMatrixAt(i, M); M.makeTranslation(p[0], y + .47, p[2]); heads.setMatrixAt(i, M); }); bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      const q = at(ps[b.i], t), text = b.what === "hold" && b.next && NAMES[b.next[1]] !== "Pass" && b.next[1] !== "dribble" ? NAMES[b.next[1]] : NAMES[b.what], screen = b.team === 0 && b.u > 3.7 && b.u < 4.7 ? at(ps[3], t) : null; if (screen) return [{ x: screen.x, y: 2.4, z: screen.z, text: "Screen" }]; return [text && { x: q.x, y: 2.45 + lift(b.i, t), z: q.z, text }].filter(Boolean);
    } };
}
