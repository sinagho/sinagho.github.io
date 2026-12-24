/* The living background of the first screen: one cloud of dots with three scenes.
   Trajectories: a small crowd that avoids each other, with links between people who react. The walking bodies are in bodies.js.
   Social interaction: one person walks past a group, a pair and somebody far away. Wearable signals: drawn examples.
   The scenes change by themselves until the reader picks one. */
{
const canvas = document.getElementById("field"), c = canvas.getContext("2d"), picks = [...document.querySelectorAll("#backs [data-back]")], caption = document.getElementById("shape"), hero = document.getElementById("top");
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v, a = 0, b = 1) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const rnd = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.545; return v - Math.floor(v); }, TAU = Math.PI * 2, HOLD = 10, MORPH = 1.6;
let W = 0, H = 0, N = 0, Z = { x: 0, y: 0, w: 1, h: 1 }, t = 3, seen = true, busy = false, before = 0, col = {}, now = "crowd", was = null, since = 9, chosen = false, turnAt = HOLD;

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
    const d = Math.hypot(a.gx - a.x, a.gz - a.z) || 1; let fx = (a.gx - a.x) / d * a.v - a.vx, fz = (a.gz - a.z) / d * a.v - a.vz, near = 0; fx *= 1.8; fz *= 1.8;
    for (const b of crowd) if (a !== b) { const wx = b.x - a.x, wz = b.z - a.z, l = Math.hypot(wx, wz) || .1; if (l > 5) continue; if (l < .85) { fx -= wx / l * (.85 - l) * 14; fz -= wz / l * (.85 - l) * 14; near = 1; }
      const vx = a.vx - b.vx, vz = a.vz - b.vz, q = vx * vx + vz * vz, m = wx * vx + wz * vz; if (q < .02 || m <= 0) continue; const tau = m / q, px = wx - vx * tau, pz = wz - vz * tau, miss = Math.hypot(px, pz); if (tau > 4 || miss > .95) continue; const s = 2.6 * Math.exp(-tau / 1.7) * (1 - miss / 1.05), v = Math.hypot(a.vx, a.vz) || 1; let nx = -px / (miss || 1), nz = -pz / (miss || 1); if (miss < .2) { nx = -a.vz / v; nz = a.vx / v; } fx += nx * s * 2; fz += nz * s * 2; near = Math.max(near, Math.exp(-tau / 1.6)); }
    a.vx += fx * dt; a.vz += fz * dt; const v = Math.hypot(a.vx, a.vz); if (v > a.v * 1.3) { a.vx *= a.v * 1.3 / v; a.vz *= a.v * 1.3 / v; } a.near += (near - a.near) * Math.min(1, dt * 3); a.on = Math.min(1, a.on + dt);
  }
  for (const a of crowd) { a.x += a.vx * dt; a.z += a.vz * dt; a.ph += Math.hypot(a.vx, a.vz) * dt / 1.42; if (keep) { a.past.push([a.x, a.z]); if (a.past.length > 16) a.past.shift(); } if (Math.abs(a.x) > EX + 1.8 || Math.abs(a.z) > EZ + 2.2) enter(a); }
}
/* ground metres to the screen, seen from above at an angle */
const eye = (x, y, z) => { const far = 15.5, d = far - z * .86, k = far / d * Math.min(Z.w / 9.6, Z.h / 6.6); return [Z.x + Z.w / 2 + x * k, Z.y + Z.h * .52 + (z * .56 - y * .84) * k, k]; };
const tone = i => [col.one, col.two, col.three][i % 3];
const drawDot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

const room = (x, y) => clamp((x - Z.x + 6) / 60) * clamp((Z.y + Z.h + 20 - y) / 34);
const stand = a => { const f = eye(a.x, 0, a.z); return room(f[0], f[1]); };
const scenes = {
  crowd: { say: "People react to each other, and each path has several futures", at(i) {
    const n = crowd.length, a = crowd[i % n], k = Math.floor(i / n), v = Math.hypot(a.vx, a.vz) || 1, hx = a.vx / v, hz = a.vz / v, [x, y, z] = skin(a.i % 2 ? "suit Walk" : "casual Walk", Math.floor(k * P / Math.ceil(N / n)) , a.ph), p = eye(a.x + hx * z + hz * x, y, a.z + hz * z - hx * x); return [p[0], p[1], p[2] * .026, a.i, a.on * stand(a)];
  }, under(k) {
    /* who reacts to whom: people on a collision course within the next seconds */
    for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) { const a = crowd[i], b = crowd[j], wx = b.x - a.x, wz = b.z - a.z, d = Math.hypot(wx, wz); if (d > 4.6) continue; const vx = b.vx - a.vx, vz = b.vz - a.vz, q = vx * vx + vz * vz || 1, s = clamp(-(wx * vx + wz * vz) / q, 0, 3.5), miss = Math.hypot(wx + vx * s, wz + vz * s), w = Math.exp(-((miss / 1.5) ** 2)) * Math.exp(-s / 2.6) * (1 - ease(d, 2.8, 4.6)) * Math.min(a.on, b.on); if (w > .08) link(eye, a, b, w, col.two, k); }
    for (const a of crowd) { const color = tone(a.i), v = Math.hypot(a.vx, a.vz) || 1; c.strokeStyle = c.fillStyle = color; c.lineCap = "round";
      const past = [...a.past, [a.x, a.z]]; for (let q = 1; q < past.length; q++) { const [x1, y1, s] = eye(past[q - 1][0], 0, past[q - 1][1]), [x2, y2] = eye(past[q][0], 0, past[q][1]); c.globalAlpha = k * a.on * .5 * q / past.length * room(x2, y2); c.lineWidth = s * .07; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
      const gd = Math.hypot(a.gx - a.x, a.gz - a.z) || 1; for (let m = 0; m < 5; m++) { const open = (m - 2) / 2 * (.2 + .5 * a.near) + .12 * Math.sin(t * 1.4 + m * 2 + a.i), odds = m === 2 ? 1 : .35 + .35 * Math.sin(t * .9 + m * 1.7 + a.i); if (room(...eye(a.x, 0, a.z)) < .1) continue; let x = a.x, z = a.z, dx = a.vx, dz = a.vz; c.beginPath(); let p = eye(x, 0, z); c.moveTo(p[0], p[1]); const dots = [];
        for (let q = 1; q <= 9; q++) { const b = q / 9 * .3; let ux = mix(dx, (a.gx - a.x) / gd * a.v, b), uz = mix(dz, (a.gz - a.z) / gd * a.v, b); const g = open * .2, ox = ux * Math.cos(g) - uz * Math.sin(g), oz = ux * Math.sin(g) + uz * Math.cos(g); dx = ox; dz = oz; x += dx * .27; z += dz * .27; p = eye(x, 0, z); c.lineTo(p[0], p[1]); dots.push(p); }
        if (m === 2) dots.forEach((p, q) => { c.globalAlpha = k * a.on * (1 - q / 11) * room(p[0], p[1]); drawDot(p[0], p[1], p[2] * .05); }); else { c.globalAlpha = k * a.on * .3 * odds * room(p[0], p[1]); c.lineWidth = p[2] * .075; c.stroke(); } } }
  } },
  social: { say: "How strongly do people influence each other right now?", at(i) {
    const n = MEN, a = i % n, k = Math.floor(i / n), q = guest(a), [x, y, z] = skin(q.talk ? "casual Interact" : a % 2 ? "suit Walk" : "casual Walk", Math.floor(k * P * 1.7 / Math.ceil(N / n)), q.talk ? t / 2.6 + a * .3 : q.ph), p = near(q.x + q.hx * z + q.hz * x, y, q.z + q.hz * z - q.hx * x); return [p[0], p[1], Math.max(.9, p[2] * .0175), q.tone, 1];
  }, under(k) {
    const G = Array.from({ length: MEN }, (_, i) => guest(i)); G.forEach((q, i) => { const [x, y, s] = near(q.x, 0, q.z); c.strokeStyle = c.fillStyle = tone(q.tone); c.globalAlpha = k * .12; c.beginPath(); c.ellipse(x, y, s * .46, s * .25, 0, 0, TAU); c.fill(); c.globalAlpha = k * .7; c.lineWidth = i ? 1.4 : 2.6; c.stroke(); if (!i) for (const h of [0, .5]) { const u = (t * .32 + h) % 1; c.globalAlpha = k * .4 * (1 - u); c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y, s * (.46 + 1.7 * u), s * (.25 + .93 * u), 0, 0, TAU); c.stroke(); } });
    for (let a = 0; a < MEN; a++) for (let b = a + 1; b < MEN; b++) { const d = Math.hypot(G[a].x - G[b].x, G[a].z - G[b].z), w = (1 - ease(d, .9, a ? 2.3 : 3.6)) * (a ? .75 : 1); if (w > .03) link(near, G[b], G[a], w, a ? tone(G[b].tone) : col.two, k); }
  } },
  signals: { say: "What a watch records during a day (drawn example)", at(i) { const r = i % 4, per = Math.ceil(N / 4), k = Math.floor(i / 4), x = Z.x - Z.w * .1 + (k + .5) / per * Z.w * 1.1; return r === 3 ? (() => { const n = 26, b = Math.floor(k / per * n), m = Math.floor((k % 11)), on = Math.sin((b + Math.floor(t * 1.5)) * 1.3) + Math.sin((b + Math.floor(t * 1.5)) * .37) > -.1; return [Z.x + (b + .5) / n * Z.w, row(3) - (on ? m : 0) * Z.h * .012, 2, 0, on ? .9 : .35]; })() : [x, wave(r, x), 1.7, r, .95]; },
  over(k) { const n = ["Heart rate (PPG)", "Movement (ACC)", "Skin response (EDA)", "People near (Bluetooth)"]; n.forEach((s, r) => { c.font = `600 ${Z.w < 420 ? 13 : 14.5}px "Figtree",system-ui,sans-serif`; c.textAlign = "left"; c.textBaseline = "middle"; const y = row(r) - Z.h * .135, w = c.measureText(s).width; c.globalAlpha = k * .85; c.fillStyle = col.bg; c.fillRect(Z.x + 2, y - 10, w + 8, 20); c.globalAlpha = k; c.fillStyle = col.ink; c.fillText(s, Z.x + 6, y); }); },
  under(k) { for (let r = 0; r < 3; r++) { c.beginPath(); for (let x = Z.x; x <= Z.x + Z.w; x += 2) c.lineTo(x, wave(r, x)); c.strokeStyle = tone(r); c.globalAlpha = k * .55; c.lineWidth = 1.8; c.lineJoin = "round"; c.stroke(); } } },
};
/* seven people: 0 walks around and through the others, 1 to 3 talk, 4 and 5 walk side by side, 6 stands far away */
const MEN = 7, near = (x, y, z) => { const far = 11, d = far - z * .8, k = far / d * Math.min(Z.w / 7.3, Z.h / 4.7); return [Z.x + Z.w / 2 + x * k, Z.y + Z.h * .6 + (z * .5 - y * .87) * k, k]; };
function guest(i) {
  const loop = (g, rx, rz, w, off) => { const a = g * w + off, x = Math.cos(a) * rx, z = Math.sin(a) * rz, vx = -Math.sin(a) * rx * w, vz = Math.cos(a) * rz * w, v = Math.hypot(vx, vz) || 1; return { x, z, hx: vx / v, hz: vz / v, ph: g * (rx + rz) / 2 * Math.abs(w) / 1.42 }; };
  if (i === 0) return { ...loop(t, 2.1 + .2 * Math.sin(t * .23), 1.4, .46, 2.2), tone: 1 }; if (i < 4) { const a = i * TAU / 3 + .5, x = Math.cos(a) * .72, z = Math.sin(a) * .5 - .05; return { x, z, hx: -Math.cos(a), hz: -Math.sin(a), talk: 1, tone: 0 }; }
  if (i < 6) { const s = i === 4 ? 1 : 1.16; return { ...loop(t, 3.05 * s, 2.2 * s, -.32, .4), tone: 2 }; } return { x: 3.1, z: -3.2, hx: -.8, hz: .6, talk: 1, tone: 0 };
}
/* influence between two people on the ground; dots run from a to b */
function link(view, a, b, w, color, k) { const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, h = Math.min(.45, d * .16), at = u => { const q = 2 * u * (1 - u) * 2 * h; return view(mix(a.x, b.x, u) - (b.z - a.z) / d * q, 0, mix(a.z, b.z, u) + (b.x - a.x) / d * q); }; c.beginPath(); for (let u = 0; u <= 1.001; u += .1) { const p = at(u); c.lineTo(p[0], p[1]); } const s = at(.5), fade = view === eye ? room(s[0], s[1]) : 1; c.strokeStyle = color; c.globalAlpha = k * (.25 + .6 * w) * fade; c.lineWidth = s[2] * (.02 + .075 * w); c.lineCap = "round"; c.stroke(); for (const g of [0, .5]) { const p = at((t * .55 + g) % 1); c.fillStyle = col.bg; c.globalAlpha = k * fade; drawDot(p[0], p[1], s[2] * .036 * (.6 + w)); } }
const row = r => Z.y + Z.h * (.2 + .235 * r);
function wave(r, x) {
  const q = (x - Z.x) / 1 - t * 42 + 90000, y = row(r), a = Z.h * .085, g = (u, m, s) => Math.exp(-(((u - m) / s) ** 2));
  if (r === 0) { let k = Math.floor(q / 62), u = q / 62 - k; u /= .9 + .18 * rnd(k, 3); return y - a * (1.15 * g(u, .3, .1) + .45 * g(u, .58, .12) - .3) * (.88 + .24 * rnd(k, 5)); }
  if (r === 1) { const e = .12 + .88 * ease(Math.sin(q / 150) + .5 * Math.sin(q / 61), -.2, .9); return y - a * e * (.6 * Math.sin(q / 5.6) + .35 * Math.sin(q / 3.1 + 1) + .3 * Math.sin(q / 13)); }
  const k = Math.floor(q / 170), u = q / 170 - k; const tail = (n, v) => (.5 + .7 * rnd(n, 8)) * (v < .1 ? ease(v, 0, .1) : Math.exp(-(v - .1) * 3.6)); return y + a * .5 - a * 1.3 * (tail(k, u) + tail(k - 1, u + 1)) - a * .12 * Math.sin(q / 90);
}
/* ---- drawing ---- */
function paint() {
  if (!W || !col.one) return; const d = Math.min(devicePixelRatio || 1, 2); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const m = was ? clamp(since / MORPH) : 1, A = scenes[was], S = scenes[now], out = was ? 1 - ease(m, 0, .35) : 0, into = was ? ease(m, .6, 1) : 1;
  if (out > 0) A.under?.(out); if (into > 0) S.under?.(into);
  for (let i = 0; i < N; i++) { let p = S.at(i); if (m < 1) { const q = A.at(i), e = ease(m * 1.35 - .35 * rnd(i, 13)), bow = Math.sin(e * Math.PI) * 30 * (rnd(i, 14) - .5); p = [mix(q[0], p[0], e) + bow, mix(q[1], p[1], e) - bow, mix(q[2], p[2], e), e < .5 ? q[3] : p[3], mix(q[4], p[4], e)]; } c.globalAlpha = p[4]; c.fillStyle = tone(p[3]); drawDot(p[0], p[1], Math.max(.7, p[2])); }
  if (out > 0) A.over?.(out); if (into > 0) S.over?.(into); c.globalAlpha = 1;
}
function show(next) { if (next !== now) { was = now; now = next; since = window.motion.on ? 0 : MORPH; if (!window.motion.on) was = null; } picks.forEach(b => b.setAttribute("aria-pressed", b.dataset.back === now)); caption.textContent = scenes[now].say; paint(); }
picks.forEach(b => b.addEventListener("click", () => { chosen = true; show(b.dataset.back); }));
function look() { const s = getComputedStyle(document.documentElement), g = n => s.getPropertyValue(n).trim(); col = { one: g("--dots"), two: g("--accent"), three: g("--dots3"), bg: g("--bg"), ink: g("--ink") }; paint(); }
function frame(ms) {
  if (!window.motion.on || !seen || document.hidden) { busy = false; return; } const dt = Math.min((ms - before) / 1000, .05); before = ms; t += dt; since += dt; if (was && since > MORPH) was = null; if (now === "crowd" || was === "crowd") stepCrowd(dt);
  if (!chosen) { turnAt -= dt; if (turnAt < 0) { turnAt = HOLD; const k = Object.keys(scenes); show(k[(k.indexOf(now) + 1) % k.length]); } } paint(); requestAnimationFrame(frame);
}
function wake() { if (!busy && window.motion.on && seen) { busy = true; before = performance.now(); requestAnimationFrame(frame); } }
/* the scene sits beside the text on wide screens and under it on narrow ones */
function size() {
  const d = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; if (!W) return; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); const box = document.getElementById("field-space").getBoundingClientRect(), h = hero.getBoundingClientRect(); Z = { x: box.left - h.left, y: box.top - h.top, w: box.width, h: box.height };
  N = Z.w < 380 ? 1380 : 2760; const n = Z.w < 380 ? 10 : 16; if (crowd.length !== n) people(n); paint();
}
new ResizeObserver(size).observe(canvas); document.fonts?.ready.then(size);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
new MutationObserver(look).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", look); document.addEventListener("visibilitychange", wake); addEventListener("motion", wake);
size(); look(); show(now);
window.field = { show(n, s) { chosen = true; was = null; if (s !== undefined) { t = s; for (let k = 0; k < Math.min(400, s * 20); k++) stepCrowd(.05); } show(n); }, info: () => ({ now, t, chosen, N }) };   /* handy for trying things in the console */
}
