/* The living background of the first screen: one cloud of dots with three scenes.
   Trajectories: a small crowd that avoids each other, with links between people who react. The walking bodies are in bodies.js.
   Social interaction: one person walks past a group, a pair and somebody far away. Wearable signals: drawn examples, the reader chooses which.
   People can be dragged with the mouse or a finger. The scenes change by themselves until the reader picks one. */
{
const canvas = document.getElementById("field"), c = canvas.getContext("2d"), picks = [...document.querySelectorAll("#backs [data-back]")], caption = document.getElementById("shape"), hero = document.getElementById("top");
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v, a = 0, b = 1) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const rnd = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.545; return v - Math.floor(v); }, TAU = Math.PI * 2, HOLD = 12, MORPH = 1.6;
let W = 0, H = 0, N = 0, Z = { x: 0, y: 0, w: 1, h: 1 }, t = 3, seen = true, busy = false, before = 0, col = {}, now = "crowd", was = null, since = 9, chosen = false, turnAt = HOLD, held = null, over = null, aim = 0;

/* ---- bodies: dots on the skin of moving people ---- */
const B = window.BODIES, P = B.points, clip = Object.fromEntries(B.clips.map(k => { const s = atob(k.data), a = new Int8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return [k.name, { a, s: k.seconds }]; }));
const pal = (() => { const a = clip["casual Walk"].a, out = []; for (let i = 0; i < P; i++) { const d = []; for (let j = 0; j < P; j++) if (j !== i) d.push([(a[i * 3] - a[j * 3]) ** 2 + (a[i * 3 + 1] - a[j * 3 + 1]) ** 2 + (a[i * 3 + 2] - a[j * 3 + 2]) ** 2, j]); d.sort((p, q) => p[0] - q[0]); out.push(d.slice(0, 4).map(q => q[1])); } return out; })();
/* point i of a body at phase u (0 to 1), in metres: x to the side, y up, z forward */
function skin(name, i, u) {
  const { a } = clip[name], f = ((u % 1) + 1) % 1 * B.frames, f0 = Math.floor(f) % B.frames, f1 = (f0 + 1) % B.frames, w = f - Math.floor(f), g = (j, k) => mix(a[(f0 * P + j) * 3 + k], a[(f1 * P + j) * 3 + k], w) * B.step;
  const j = i % P, o = Math.floor(i / P), q = o ? pal[j][(o - 1) % 4] : j, m = o ? .5 : 0; return [mix(g(j, 0), g(q, 0), m), mix(g(j, 1), g(q, 1), m) + B.lift, mix(g(j, 2), g(q, 2), m)];
}

/* ---- the crowd ---- */
const EX = 6.2, EZ = 4; let crowd = [], clock = 0;
function enter(a, first) { const side = a.i % 4, r = k => rnd(a.i + a.trip * 17, k); a.trip++; const z = (r(1) * 2 - 1) * EZ * .8, x = (r(2) * 2 - 1) * EX * .7; [[a.x, a.z], [a.gx, a.gz]] = side === 0 ? [[-EX - 1, z], [EX + 2, (r(3) * 2 - 1) * EZ * .8]] : side === 1 ? [[EX + 1, z], [-EX - 2, (r(3) * 2 - 1) * EZ * .8]] : side === 2 ? [[x, -EZ - 1.4], [(r(3) * 2 - 1) * EX * .7, EZ + 3]] : [[x, EZ + 1.4], [(r(3) * 2 - 1) * EX * .7, -EZ - 3]]; if (first) { const k = r(5) * .75; a.x = mix(a.x, a.gx, k); a.z = mix(a.z, a.gz, k); } const d = Math.hypot(a.gx - a.x, a.gz - a.z); a.vx = (a.gx - a.x) / d * a.v; a.vz = (a.gz - a.z) / d * a.v; a.past = []; a.ph = r(6); a.near = 0; a.on = first ? 1 : 0; }
function people(n) { crowd = []; for (let i = 0; i < n; i++) { const a = { i, trip: 0, v: 1.05 + .5 * rnd(i, 9) }; enter(a, true); crowd.push(a); } for (let k = 0; k < 40; k++) stepCrowd(.05); }
function stepCrowd(dt) {
  clock += dt; const keep = clock > .12; if (keep) clock = 0;
  for (const a of crowd) {
    if (a.goal) { const [x, z] = a.goal, u = Math.min(1, dt * 9) / dt; a.vx = (x - a.x) * u; a.vz = (z - a.z) * u; a.near = 1; continue; }
    const d = Math.hypot(a.gx - a.x, a.gz - a.z) || 1; let fx = (a.gx - a.x) / d * a.v - a.vx, fz = (a.gz - a.z) / d * a.v - a.vz, near = 0; fx *= 1.8; fz *= 1.8;
    for (const b of crowd) if (a !== b) { const wx = b.x - a.x, wz = b.z - a.z, l = Math.hypot(wx, wz) || .1; if (l > 5) continue; if (l < .85) { fx -= wx / l * (.85 - l) * 14; fz -= wz / l * (.85 - l) * 14; near = 1; }
      const vx = a.vx - b.vx, vz = a.vz - b.vz, q = vx * vx + vz * vz, m = wx * vx + wz * vz; if (q < .02 || m <= 0) continue; const tau = m / q, px = wx - vx * tau, pz = wz - vz * tau, miss = Math.hypot(px, pz); if (tau > 4 || miss > .95) continue; const s = 2.6 * Math.exp(-tau / 1.7) * (1 - miss / 1.05), v = Math.hypot(a.vx, a.vz) || 1; let nx = -px / (miss || 1), nz = -pz / (miss || 1); if (miss < .2) { nx = -a.vz / v; nz = a.vx / v; } fx += nx * s * 2; fz += nz * s * 2; near = Math.max(near, Math.exp(-tau / 1.6)); }
    a.vx += fx * dt; a.vz += fz * dt; const v = Math.hypot(a.vx, a.vz); if (v > a.v * 1.3) { a.vx *= a.v * 1.3 / v; a.vz *= a.v * 1.3 / v; } a.near += (near - a.near) * Math.min(1, dt * 3); a.on = Math.min(1, a.on + dt);
  }
  for (const a of crowd) { a.x += a.vx * dt; a.z += a.vz * dt; a.ph += Math.min(2.4, Math.hypot(a.vx, a.vz)) * dt / 1.42; if (keep) { a.past.push([a.x, a.z]); if (a.past.length > 16) a.past.shift(); } if (!a.goal && (Math.abs(a.x) > EX + 1.8 || Math.abs(a.z) > EZ + 2.2)) enter(a); }
}
/* ground metres to the screen, seen from above at an angle */
const eye = (x, y, z) => { const far = 15.5, d = far - z * .86, k = far / d * Math.min(Z.w / 9.6, Z.h / 6.6); return [Z.x + Z.w / 2 + x * k, Z.y + Z.h * .52 + (z * .56 - y * .84) * k, k]; };
const tone = i => [col.one, col.two, col.three][i % 3];
const drawDot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

const room = (x, y) => clamp((x - Z.x + 6) / 60) * clamp((Z.y + Z.h + 20 - y) / 34);
const stand = a => { const f = eye(a.x, 0, a.z); return room(f[0], f[1]); };
const scenes = {
  crowd: { say: "Drag somebody and see how the others react", at(i) {
    const n = crowd.length, a = crowd[i % n], k = Math.floor(i / n), v = Math.hypot(a.vx, a.vz) || 1, hx = a.vx / v, hz = a.vz / v, [x, y, z] = skin(a.i % 2 ? "suit Walk" : "casual Walk", Math.floor(k * P * 1.7 / Math.ceil(N / n)), a.ph), p = eye(a.x + hx * z + hz * x, y, a.z + hz * z - hx * x); return [p[0], p[1], p[2] * .026, a.i, a.on * stand(a)];
  }, under(k) {
    /* who reacts to whom: people on a collision course within the next seconds */
    for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) { const a = crowd[i], b = crowd[j], wx = b.x - a.x, wz = b.z - a.z, d = Math.hypot(wx, wz); if (d > 4.6) continue; const vx = b.vx - a.vx, vz = b.vz - a.vz, q = vx * vx + vz * vz || 1, s = clamp(-(wx * vx + wz * vz) / q, 0, 3.5), miss = Math.hypot(wx + vx * s, wz + vz * s), w = Math.exp(-((miss / 1.5) ** 2)) * Math.exp(-s / 2.6) * (1 - ease(d, 2.8, 4.6)) * Math.min(a.on, b.on); if (w > .08) link(eye, a, b, w, col.two, k); }
    for (const a of crowd) { const color = tone(a.i), v = Math.hypot(a.vx, a.vz) || 1; c.strokeStyle = c.fillStyle = color; c.lineCap = "round";
      const past = [...a.past, [a.x, a.z]]; for (let q = 1; q < past.length; q++) { const [x1, y1, s] = eye(past[q - 1][0], 0, past[q - 1][1]), [x2, y2] = eye(past[q][0], 0, past[q][1]); c.globalAlpha = k * a.on * .5 * q / past.length * room(x2, y2); c.lineWidth = s * .07; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
      const gd = Math.hypot(a.gx - a.x, a.gz - a.z) || 1; for (let m = 0; m < 5; m++) { const open = (m - 2) / 2 * (.2 + .5 * a.near) + .12 * Math.sin(t * 1.4 + m * 2 + a.i), odds = m === 2 ? 1 : .35 + .35 * Math.sin(t * .9 + m * 1.7 + a.i); if (room(...eye(a.x, 0, a.z)) < .1) continue; let x = a.x, z = a.z, dx = a.vx, dz = a.vz; c.beginPath(); let p = eye(x, 0, z); c.moveTo(p[0], p[1]); const dots = [];
        for (let q = 1; q <= 9; q++) { const b = q / 9 * .3; let ux = mix(dx, (a.gx - a.x) / gd * a.v, b), uz = mix(dz, (a.gz - a.z) / gd * a.v, b); const g = open * .2, ox = ux * Math.cos(g) - uz * Math.sin(g), oz = ux * Math.sin(g) + uz * Math.cos(g); dx = ox; dz = oz; x += dx * .27; z += dz * .27; p = eye(x, 0, z); c.lineTo(p[0], p[1]); dots.push(p); }
        if (m === 2) dots.forEach((p, q) => { c.globalAlpha = k * a.on * (1 - q / 11) * room(p[0], p[1]); drawDot(p[0], p[1], p[2] * .05); }); else { c.globalAlpha = k * a.on * .3 * odds * room(p[0], p[1]); c.lineWidth = p[2] * .075; c.stroke(); } } }
  } },
  social: { say: "Drag people, or click one to open the graph", at(i) {
    const n = MEN, a = i % n, k = Math.floor(i / n), q = guest(a), j = Math.floor(k * P * 1.7 / Math.ceil(N / n)), rest = () => skin("casual Interact", j, t / 2.6 + a * .3); let v = q.talk || spread === 1 ? rest() : skin(a % 2 ? "suit Walk" : "casual Walk", j, q.ph); if (!q.talk && spread > 0 && spread < 1) { const r = rest(); v = v.map((m, s) => mix(m, r[s], spread)); } const [x, y, z] = v, p = near(q.x + q.hx * z + q.hz * x, y, q.z + q.hz * z - q.hx * x); return [p[0], p[1], Math.max(.9, p[2] * .0175), q.tone, 1];
  }, under(k) {
    const G = Array.from({ length: MEN }, (_, i) => guest(i)); G.forEach((q, i) => { const [x, y, s] = near(q.x, 0, q.z); c.strokeStyle = c.fillStyle = tone(q.tone); c.globalAlpha = k * .12; c.beginPath(); c.ellipse(x, y, s * .46, s * .25, 0, 0, TAU); c.fill(); c.globalAlpha = k * .7; c.lineWidth = i ? 1.4 : 2.6; c.stroke(); if (!i) for (const h of [0, .5]) { const u = (t * .32 + h) % 1; c.globalAlpha = k * .4 * (1 - u); c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y, s * (.46 + 1.7 * u), s * (.25 + .93 * u), 0, 0, TAU); c.stroke(); } });
    for (let a = 0; a < MEN; a++) for (let b = a + 1; b < MEN; b++) { const d = Math.hypot(G[a].x - G[b].x, G[a].z - G[b].z), mine = held && (held.i === a || held.i === b), w = (1 - ease(d, .9, mine ? 6.5 : a ? 2.3 : 3.6)) * (a ? .75 : 1) * (1 - spread); if (w > .03) link(near, G[b], G[a], w, a ? tone(G[b].tone) : col.two, k); }
    if (hub !== null && spread > .02) { const me = home(hub); for (let i = 0; i < MEN; i++) if (i !== hub) { const q = home(i); link(near, G[i], G[hub], .12 + .88 * (1 - ease(Math.hypot(q.x - me.x, q.z - me.z), .8, 5)), tone(G[i].tone), k * spread); } }      /* the open graph: the closer they really are, the thicker the link */
  } },
};
/* seven people: 0 walks around and through the others, 1 to 3 talk, 4 and 5 walk side by side, 6 stands far away */
const MEN = 7, near = (x, y, z) => { const far = 11, d = far - z * .8, k = far / d * Math.min(Z.w / 7.3, Z.h / 4.7); return [Z.x + Z.w / 2 + x * k, Z.y + Z.h * .6 + (z * .5 - y * .87) * k, k]; };
const OFF = Array.from({ length: MEN }, () => [0, 0]);      /* how far the reader has moved each of them */
let hub = null, spread = 0;      /* the person whose graph is open, and how far it is open (0 to 1) */
function base(i) { const g = home(i); if (hub === null || !spread) return g; const a = (i - (i > hub)) / (MEN - 1) * TAU, x = i === hub ? 0 : Math.cos(a) * 2.75, z = i === hub ? -.5 : -.5 + Math.sin(a) * 1.9, hx = i === hub ? .3 : -Math.cos(a), hz = i === hub ? .95 : -Math.sin(a); g.x = mix(g.x, x, spread); g.z = mix(g.z, z, spread); g.hx = mix(g.hx, hx, spread); g.hz = mix(g.hz, hz, spread); const v = Math.hypot(g.hx, g.hz) || 1; g.hx /= v; g.hz /= v; return g; }
function guest(i) { const g = base(i); g.x += OFF[i][0]; g.z += OFF[i][1]; return g; }
function toggle(i) { if (hub === i && aim) aim = 0; else { hub = i; aim = 1; } if (!window.motion.on) { spread = aim; OFF.forEach(o => { o[0] = o[1] = 0; }); } }
function home(i) {
  const loop = (g, rx, rz, w, off) => { const a = g * w + off, x = Math.cos(a) * rx, z = Math.sin(a) * rz, vx = -Math.sin(a) * rx * w, vz = Math.cos(a) * rz * w, v = Math.hypot(vx, vz) || 1; return { x, z, hx: vx / v, hz: vz / v, ph: g * (rx + rz) / 2 * Math.abs(w) / 1.42 }; };
  if (i === 0) return { ...loop(t, 2.1 + .2 * Math.sin(t * .23), 1.4, .46, 2.2), tone: 1 }; if (i < 4) { const a = i * TAU / 3 + .5, x = Math.cos(a) * .72, z = Math.sin(a) * .5 - .05; return { x, z, hx: -Math.cos(a), hz: -Math.sin(a), talk: 1, tone: 0 }; }
  if (i < 6) { const s = i === 4 ? 1 : 1.16; return { ...loop(t, 3.05 * s, 2.2 * s, -.32, .4), tone: 2 }; } return { x: 3.1, z: -3.2, hx: -.8, hz: .6, talk: 1, tone: 0 };
}
/* influence between two people on the ground; dots run from a to b */
function link(view, a, b, w, color, k) { const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, h = Math.min(.45, d * .16), at = u => { const q = 2 * u * (1 - u) * 2 * h; return view(mix(a.x, b.x, u) - (b.z - a.z) / d * q, 0, mix(a.z, b.z, u) + (b.x - a.x) / d * q); }; c.beginPath(); for (let u = 0; u <= 1.001; u += .1) { const p = at(u); c.lineTo(p[0], p[1]); } const s = at(.5), fade = view === eye ? room(s[0], s[1]) : 1; c.strokeStyle = color; c.globalAlpha = k * (.25 + .6 * w) * fade; c.lineWidth = s[2] * (.02 + .075 * w); c.lineCap = "round"; c.stroke(); for (const g of [0, .5]) { const p = at((t * .55 + g) % 1); c.fillStyle = col.bg; c.globalAlpha = k * fade; drawDot(p[0], p[1], s[2] * .036 * (.6 + w)); } }
/* ---- signals of a watch: drawn examples. The panel (#signals in index.html) holds one lane per signal, the traces are drawn here ---- */
const panel = document.getElementById("signals"), lanes = [...panel.querySelectorAll(".lane")].map((box, i) => ({ kind: box.dataset.lane, button: panel.querySelector(`[data-signal="${box.dataset.lane}"]`), box, value: box.querySelector("small"), tone: i % 3, on: 1, x: 0, y: 0, w: 1, a: 1, top: 0, end: 0 })), isOn = l => l.button.getAttribute("aria-pressed") === "true";
let line = .68, told = -1;      /* the vertical line through all lanes, as a share of their width; it follows the pointer */
function arrange() { for (const l of lanes) l.box.classList.toggle("off", !isOn(l)); panel.classList.toggle("none", !lanes.some(isOn)); }
lanes.forEach(l => { l.on = +isOn(l); }); arrange();
function measure() { const h = canvas.getBoundingClientRect(); for (const l of lanes) { const b = l.box.getBoundingClientRect(), s = l.box.firstElementChild.getBoundingClientRect(); l.x = s.right - h.left + 10; l.w = Math.max(20, b.right - h.left - 12 - l.x); l.top = b.top - h.top; l.end = b.bottom - h.top; l.y = (l.top + l.end) / 2; l.a = Math.max(2, Math.min(56, b.height * .36)); } }
function wave(l, x) {
  const { kind, y, a } = l, q = x - l.x + t * 34 + 9000, g = (u, m, s) => Math.exp(-(((u - m) / s) ** 2));
  if (kind === "hr") { const k = Math.floor(q / 52), u = (q / 52 - k) / (.9 + .18 * rnd(k, 3)); return y + a * .55 - a * (1.5 * g(u, .3, .1) + .6 * g(u, .58, .12)) * (.85 + .24 * rnd(k, 5)); }
  if (kind === "acc") { const e = .1 + .9 * ease(Math.sin(q / 120) + .5 * Math.sin(q / 51), -.2, .9); return y - a * e * (.55 * Math.sin(q / 4.6) + .3 * Math.sin(q / 2.7 + 1) + .2 * Math.sin(q / 11)); }
  if (kind === "gps") { const k = Math.floor(q / 95), v = n => rnd(n, 21) * 1.7 - .85; return y - a * mix(v(k - 1), v(k), ease(q / 95 - k, .1, .5)); }
  const k = Math.floor(q / 130), u = q / 130 - k, tail = (n, v) => (.5 + .7 * rnd(n, 8)) * (v < .1 ? ease(v, 0, .1) : Math.exp(-(v - .1) * 3.6)); return y + a * .8 - a * 1.35 * (tail(k, u) + tail(k - 1, u + 1));
}
/* things that happen at single moments: an answer to a question (EMA), somebody near (Bluetooth) */
/* what a lane says at the vertical line */
function reading(l, x) {
  const q = x - l.x + t * 34 + 9000; if (l.kind === "hr") return Math.round(74 + 9 * Math.sin(q / 310) + 4 * Math.sin(q / 97)) + " bpm";
  if (l.kind === "acc") return (1.4 * (.1 + .9 * ease(Math.sin(q / 120) + .5 * Math.sin(q / 51), -.2, .9))).toFixed(1) + " g";
  if (l.kind === "gps") { const k = Math.floor(q / 95), u = q / 95 - k; return u > .1 && u < .5 && Math.abs(rnd(k, 21) - rnd(k - 1, 21)) > .12 ? "on the way" : "in one place"; } if (l.kind === "eda") return (2 + 1.6 * (l.y + l.a * .8 - wave(l, x)) / l.a).toFixed(1) + " \u00b5S";
  const m = closest(l, x); if (l.kind === "ble") return (m && crowded(m.b) > .1 ? Math.round(crowded(m.b) * 7) : 0) + " near"; return m ? ["Very low", "Low", "Okay", "Good", "Very good"][Math.floor(rnd(m.b, 33) * 5)] : "no answer";
}
function closest(l, x) { const step = l.kind === "ema" ? 30 : 13; let best = null, d = step * .75; for (let s = 0; s <= Math.ceil(l.w / step); s++) { const m = moment(l, s, step), e = Math.abs(m.x - x); if (m.there && e < d && (step === 13 || asked(m.b))) { d = e; best = m; } } return best; }
function moment(l, s, step) { const q = t * 34 + 9000, first = Math.ceil(q / step), b = first + s, x = l.x + b * step - q + (rnd(b, 31) - .5) * step * .3, there = x < l.x + l.w && x > l.x ? 1 : 0; return { b, x, there }; }
const answer = (l, b) => l.a * (.8 - .4 * Math.floor(rnd(b, 33) * 5)), asked = b => rnd(b, 34) > .15, crowded = b => Math.sin(b * 1.3) + Math.sin(b * .37) > -.1 ? .35 + .65 * rnd(b, 36) : .04;
scenes.signals = { say: "Choose the signals and move the line over them", at(i) {
  const l = lanes[i % lanes.length], per = Math.ceil(N / lanes.length), k = Math.floor(i / lanes.length);
  if (l.kind === "ema") { const n = Math.ceil(l.w / 30), m = moment(l, k % n, 30), j = Math.floor(k / n), g = j * 2.4, e = Math.min(3.4, l.a * .22) * Math.sqrt((j + .5) / Math.ceil(per / n)); return [m.x + Math.cos(g) * e, l.y + answer(l, m.b) + Math.sin(g) * e, 1.5, l.tone, l.on * m.there * (asked(m.b) ? 1 : 0)]; }
  if (l.kind === "ble") { const n = Math.ceil(l.w / 13), m = moment(l, k % n, 13), tall = crowded(m.b); return [m.x, l.y + l.a * .85 - rnd(k, 37) * tall * l.a * 1.7, 1.5, l.tone, l.on * m.there]; }
  const x = l.x + (k + .5) / per * l.w; return [x, wave(l, x), 1.4, l.tone, l.on * .9];
}, under(k) {
  const first = lanes[0], y1 = first.top, y2 = lanes.at(-1).end, cut = first.x + line * first.w; c.lineWidth = 1; c.strokeStyle = col.ink; if (!lanes.some(isOn)) k = 0;
  for (let g = 0; g <= 4; g++) { const x = Math.round(first.x + first.w * g / 4) + .5; c.globalAlpha = k * .09; c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y2); c.stroke(); }
  c.globalAlpha = k * .6; c.lineWidth = 1.4; c.beginPath(); c.moveTo(cut, y1); c.lineTo(cut, y2); c.stroke();
  for (const l of lanes) {
    if (!l.on || l.kind === "ema" || l.kind === "ble") continue; c.beginPath(); for (let x = l.x; x <= l.x + l.w; x += 1.5) c.lineTo(x, wave(l, x)); c.strokeStyle = tone(l.tone); c.globalAlpha = k * .6 * l.on; c.lineWidth = 1.7; c.lineJoin = "round"; c.stroke(); }
}, over(k) {
  for (const l of lanes) if (l.on && (l.kind === "ema" || l.kind === "ble")) { const step = l.kind === "ema" ? 30 : 13; c.fillStyle = c.strokeStyle = tone(l.tone); c.globalAlpha = k * l.on; for (let s = 0; s < Math.ceil(l.w / step); s++) { const m = moment(l, s, step); if (!m.there) continue; if (step === 30) { if (asked(m.b)) drawDot(m.x, l.y + answer(l, m.b), Math.min(5.4, l.a * .34)); } else { c.lineWidth = 3.6; c.lineCap = "round"; c.beginPath(); c.moveTo(m.x, l.y + l.a * .85); c.lineTo(m.x, l.y + l.a * (.85 - 1.7 * crowded(m.b))); c.stroke(); } } }
  const spot = (x, y, color) => { c.fillStyle = col.bg; drawDot(x, y, 7); c.fillStyle = color; drawDot(x, y, 5); };
  for (const l of lanes) if (l.on > .5) { const cut = l.x + line * l.w; c.globalAlpha = k * l.on; if (l.kind === "ema" || l.kind === "ble") { const m = closest(l, cut); if (!m) continue; if (l.kind === "ema") { c.strokeStyle = tone(l.tone); c.lineWidth = 1.8; c.beginPath(); c.arc(m.x, l.y + answer(l, m.b), 9, 0, TAU); c.stroke(); } else { c.fillStyle = c.strokeStyle = tone(l.tone); c.lineWidth = 6.5; c.lineCap = "round"; c.beginPath(); c.moveTo(m.x, l.y + l.a * .85); c.lineTo(m.x, l.y + l.a * (.85 - 1.7 * crowded(m.b))); c.stroke(); } } else spot(cut, wave(l, cut), tone(l.tone)); }
  if (k === 1 && (!window.motion.on || Math.abs(t - told) > .2)) { told = t; for (const l of lanes) if (isOn(l)) { const s = reading(l, l.x + line * l.w); if (l.value.textContent !== s) l.value.textContent = s; } }
} };
lanes.forEach(l => l.button.addEventListener("click", () => { l.button.setAttribute("aria-pressed", !isOn(l)); chosen = true; arrange(); if (!window.motion.on) { l.on = +isOn(l); paint(); } }));
const again = new ResizeObserver(() => { if (!window.motion.on) paint(); }); lanes.forEach(l => again.observe(l.box)); panel.addEventListener("transitionend", () => { if (!window.motion.on) paint(); });

/* ---- drawing ---- */
function paint() {
  if (!W || !col.one) return; const d = Math.min(devicePixelRatio || 1, 2); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const m = was ? clamp(since / MORPH) : 1, A = scenes[was], S = scenes[now], out = was ? 1 - ease(m, 0, .35) : 0, into = was ? ease(m, .6, 1) : 1;
  if (now === "signals" || was === "signals") measure();
  if (out > 0) A.under?.(out); if (into > 0) S.under?.(into);
  const mark = held || over; if (mark && mark.scene === now && !was) { const q = now === "crowd" ? crowd[mark.i] : guest(mark.i), [x, y, s] = (now === "crowd" ? eye : near)(q.x, 0, q.z), R = now === "crowd" ? .55 : .62; c.globalAlpha = held ? .95 : .55; c.strokeStyle = col.ink; c.lineWidth = held ? 2.6 : 1.8; c.beginPath(); c.ellipse(x, y, s * R, s * R * .55, 0, 0, TAU); c.stroke(); }
  for (let i = 0; i < N; i++) { let p = S.at(i); if (m < 1) { const q = A.at(i), e = ease(m * 1.35 - .35 * rnd(i, 13)), bow = Math.sin(e * Math.PI) * 30 * (rnd(i, 14) - .5); p = [mix(q[0], p[0], e) + bow, mix(q[1], p[1], e) - bow, mix(q[2], p[2], e), e < .5 ? q[3] : p[3], mix(q[4], p[4], e)]; } c.globalAlpha = p[4]; c.fillStyle = tone(p[3]); drawDot(p[0], p[1], Math.max(.7, p[2])); }
  if (out > 0) A.over?.(out); if (into > 0) S.over?.(into); c.globalAlpha = 1;
}
const ORDER = ["crowd", "social", "signals"];
function show(next) { if (next !== now) { drop(); over = null; if (next === "social") { hub = null; aim = spread = 0; } if (next === "social") OFF.forEach(o => { o[0] = o[1] = 0; }); was = now; now = next; since = window.motion.on ? 0 : MORPH; if (!window.motion.on) was = null; } picks.forEach(b => b.setAttribute("aria-pressed", b.dataset.back === now)); caption.textContent = scenes[now].say; panel.classList.toggle("on", now === "signals"); dispatchEvent(new CustomEvent("scene", { detail: now })); paint(); }
const turn = d => { turnAt = HOLD; show(ORDER[(ORDER.indexOf(now) + d + 3) % 3]); };
picks.forEach(b => b.addEventListener("click", () => { chosen = true; show(b.dataset.back); }));
document.querySelectorAll("#backs [data-step]").forEach(b => b.addEventListener("click", () => turn(+b.dataset.step)));

/* ---- dragging people ---- */
const place = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
/* the ground point under a screen point: eye() and near() the other way round */
function ground(X, Y) { const [far, p, g, s, cy] = now === "crowd" ? [15.5, .86, .56, Math.min(Z.w / 9.6, Z.h / 6.6), .52] : [11, .8, .5, Math.min(Z.w / 7.3, Z.h / 4.7), .6], q = (Y - Z.y - Z.h * cy) / (far * s), z = q * far / (g + p * q), k = far / (far - z * p) * s; return [(X - Z.x - Z.w / 2) / k, z]; }
function find(X, Y) {
  if (now === "signals" || was) return null; const list = now === "crowd" ? crowd : OFF.map((_, i) => guest(i)), view = now === "crowd" ? eye : near; let best = null, low = -1e9;
  list.forEach((q, i) => { const [x, y, s] = view(q.x, 0, q.z); if (Math.abs(X - x) < s * .4 + 9 && Y < y + s * .2 + 8 && Y > y - s * 1.6 - 6 && y > low && (now === "social" || stand(q) > .3)) { low = y; best = { scene: now, i, dx: X - x, dy: Y - y }; } }); return best;
}
function drag(X, Y) {
  const [x, z] = ground(X - held.dx, Y - held.dy);
  if (now === "crowd") { const a = crowd[held.i]; a.goal = [clamp(x, -EX * .85, EX * .85), clamp(z, -EZ, EZ * .9)]; if (!window.motion.on) { [a.x, a.z] = a.goal; a.past = []; } }
  else { const h = base(held.i); OFF[held.i][0] = clamp(x, -3.5, 3.5) - h.x; OFF[held.i][1] = clamp(z, -4, 2.6) - h.z; held.at = [X, Y]; }
  if (!window.motion.on) paint();
}
function drop() { if (!held) return; if (held.scene === "crowd") { const a = crowd[held.i], v = Math.hypot(a.gx - a.x, a.gz - a.z) || 1; a.goal = null; a.vx = (a.gx - a.x) / v * a.v; a.vz = (a.gz - a.z) / v * a.v; } held = null; turnAt = Math.max(turnAt, HOLD); canvas.style.cursor = ""; }
function aimLine(e) { if (now !== "signals") return; line = clamp((place(e)[0] - lanes[0].x) / lanes[0].w); if (!window.motion.on) paint(); }
canvas.addEventListener("pointerdown", e => { if (e.button) return; aimLine(e); const q = find(...place(e)); if (!q) return; held = q; held.from = place(e); canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; drag(...place(e)); });
canvas.addEventListener("pointermove", e => { if (held) return drag(...place(e)); aimLine(e); if (e.pointerType === "touch") return; const q = find(...place(e)), new_ = q?.i !== over?.i; over = q; canvas.style.cursor = q ? "grab" : ""; if (new_ && !window.motion.on) paint(); });
for (const k of ["pointerup", "pointercancel"]) canvas.addEventListener(k, e => { if (held && k === "pointerup" && held.scene === "social") { const [X, Y] = place(e); if (Math.hypot(X - held.from[0], Y - held.from[1]) < 6) toggle(held.i); } drop(); if (!window.motion.on) paint(); }); canvas.addEventListener("pointerleave", () => { over = null; });
canvas.addEventListener("touchstart", e => { const q = e.touches[0]; if (e.touches.length === 1 && find(...place(q))) e.preventDefault(); }, { passive: false });      /* a finger on a person drags, elsewhere it scrolls */
function look() { const s = getComputedStyle(document.documentElement), g = n => s.getPropertyValue(n).trim(); col = { one: g("--dots"), two: g("--accent"), three: g("--dots3"), bg: g("--bg"), ink: g("--ink") }; paint(); }
function frame(ms) {
  if (!window.motion.on || !seen || document.hidden) { busy = false; return; } const dt = Math.min((ms - before) / 1000, .05); before = ms; t += dt; since += dt; for (const l of lanes) { const d = isOn(l) - l.on; l.on = Math.abs(d) < .01 ? +isOn(l) : l.on + d * Math.min(1, dt * 7); } if (was && since > MORPH) was = null; if (now === "crowd" || was === "crowd") stepCrowd(dt);
  if (held && now === "social" && held.at) drag(...held.at); if (spread !== aim) { spread = Math.abs(aim - spread) < .004 ? aim : spread + (aim - spread) * Math.min(1, dt * 4); if (!spread) hub = null; if (!held) for (const o of OFF) { o[0] *= 1 - Math.min(1, dt * 4); o[1] *= 1 - Math.min(1, dt * 4); } }
  if (now === "social" && !aim) for (const i of [0, 4, 5]) if (held?.i !== i) { const f = Math.exp(-dt * .9); OFF[i][0] *= f; OFF[i][1] *= f; }      /* walkers find back to their way, the others stay where they are put */
  if (!chosen && !held) { turnAt -= dt; if (turnAt < 0) turn(1); } paint(); requestAnimationFrame(frame);
}
function wake() { if (!busy && window.motion.on && seen) { busy = true; before = performance.now(); requestAnimationFrame(frame); } }
/* the scene sits beside the text on wide screens and under it on narrow ones */
function size() {
  const d = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; if (!W) return; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); const box = document.getElementById("field-space").getBoundingClientRect(), h = hero.getBoundingClientRect(); Z = { x: box.left - h.left, y: box.top - h.top, w: box.width, h: box.height };
  N = Z.w < 380 ? 1380 : 2760; const n = Z.w < 380 ? 6 : 8; if (crowd.length !== n) people(n); paint();
}
new ResizeObserver(size).observe(canvas); document.fonts?.ready.then(size);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
new MutationObserver(look).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", look); document.addEventListener("visibilitychange", wake); addEventListener("motion", wake);
size(); look(); show(now);
window.field = { show(n, s) { chosen = true; was = null; if (s !== undefined) { t = s; for (let k = 0; k < Math.min(400, s * 20); k++) stepCrowd(.05); } show(n); }, info: () => ({ now, t, chosen, N, spread, hub, ready: !was, held: held?.i ?? null, spots: (now === "crowd" ? crowd : OFF.map((_, i) => guest(i))).map(q => { const p = (now === "crowd" ? eye : near)(q.x, .8, q.z); return [Math.round(p[0]), Math.round(p[1])]; }) }) };   /* handy for trying things in the console */
}
