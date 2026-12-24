/* Parts shared by the 3D scenes: walking paths, people, cars, a robot, ground textures and the drawn forecasts. */
import * as T from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";
import { clone } from "./lib/utils/SkeletonUtils.js";

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (v, a, b) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const mix = (a, b, w) => a + (b - a) * w;
export function dice(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

/* ---- paths ----
   A path is a list of [second, x, z]. It loops after `len` seconds.
   With `shift` set, the agent leaves the scene at the end and comes in again at the start. */
const RATE = 20;
export function path(knots, len, shift = null, round = .7) {
  const n = Math.round(len * RATE), x = new Float32Array(n), z = new Float32Array(n), last = knots.at(-1), first = knots[0];
  const ks = shift === null ? [[last[0] - len, last[1], last[2]], ...knots, [first[0] + len, first[1], first[2]]] : [...knots, [1e9, last[1], last[2]]];
  const cut = shift === null ? -1 : Math.round(((len - shift) % len) * RATE) % n;
  for (let i = 0, j = 0; i < n; i++) {
    const t = i / RATE; while (j < ks.length - 2 && ks[j + 1][0] <= t) j++;
    const a = ks[j], b = ks[j + 1], w = clamp((t - a[0]) / (b[0] - a[0])), at = cut < 0 ? i : (i + cut) % n;
    x[at] = mix(a[1], b[1], w); z[at] = mix(a[2], b[2], w);
  }
  const p = { n, len, x, z, cut }; smooth(p, round); smooth(p, round); return p;
}
const step = (p, i, d) => {                       /* index i + d, held at the ends of a path that leaves the scene */
  if (p.cut < 0) return ((i + d) % p.n + p.n) % p.n;
  const u = (i - p.cut + p.n) % p.n; return (clamp(u + d, 0, p.n - 1) + p.cut) % p.n;
};
export function smooth(p, sec) {
  const r = Math.round(sec * RATE / 2);
  for (const c of ["x", "z"]) { const a = p[c], o = new Float32Array(p.n); for (let i = 0; i < p.n; i++) { let s = 0; for (let d = -r; d <= r; d++) s += a[step(p, i, d)]; o[i] = s / (2 * r + 1); } p[c] = o; }
}
/* push people away from each other wherever two paths come too close */
export function keepApart(ps, gap, fixed = []) {
  for (let round = 0; round < 3; round++) {
    for (let pass = 0; pass < 10; pass++) for (let i = 0; i < ps[0].n; i++) for (let a = 0; a < ps.length; a++) {
      for (let b = a + 1; b < ps.length; b++) {
        const A = ps[a], B = ps[b], need = (gap + (A.wide || 0) + (B.wide || 0)); let dx = B.x[i] - A.x[i], dz = B.z[i] - A.z[i]; const d = Math.hypot(dx, dz);
        if (d >= need) continue; if (d < .01) { dx = .01; dz = .01; }
        const m = (need - d) / (d || .014) / 2; A.x[i] -= dx * m; A.z[i] -= dz * m; B.x[i] += dx * m; B.z[i] += dz * m;
      }
      for (const [fx, fz, r] of fixed) { const A = ps[a], dx = A.x[i] - fx, dz = A.z[i] - fz, d = Math.hypot(dx, dz) || .01; if (d < r) { A.x[i] = fx + dx / d * r; A.z[i] = fz + dz / d * r; } }
    }
    if (round < 2) ps.forEach(p => smooth(p, .8));
  }
  ps.forEach(p => smooth(p, .3));
}
/* speed, body direction and step phase, so that feet do not slide */
export function finish(p, look, { stride = v => mix(1.45, 3.1, ease(v, 2, 3.8)), side = null } = {}) {
  const n = p.n, v = p.v = new Float32Array(n), hx = new Float32Array(n), hz = new Float32Array(n), ph = p.ph = new Float32Array(n), s0 = Math.max(p.cut, 0);
  for (let i = 0; i < n; i++) { const a = step(p, i, -2), b = step(p, i, 2); v[i] = Math.hypot(p.x[b] - p.x[a], p.z[b] - p.z[a]) * RATE / 4; }
  let px = 0, pz = 1;
  for (let k = 0; k < n * 2; k++) {
    const i = (s0 + k) % n, a = step(p, i, -2), b = step(p, i, 2), L = Math.hypot(p.x[b] - p.x[a], p.z[b] - p.z[a]);
    if (side) { const q = look(i / RATE), dx = q[0] - p.x[i], dz = q[1] - p.z[i], l = Math.hypot(dx, dz) || 1, w = ease(v[i], side[0], side[1]), l2 = L || 1; px = mix(dx / l, (p.x[b] - p.x[a]) / l2, w); pz = mix(dz / l, (p.z[b] - p.z[a]) / l2, w); }
    else if (v[i] > .35) { px = (p.x[b] - p.x[a]) / L; pz = (p.z[b] - p.z[a]) / L; }
    else if (look) { const q = look(i / RATE), dx = q[0] - p.x[i], dz = q[1] - p.z[i], l = Math.hypot(dx, dz) || 1; px = dx / l; pz = dz / l; }
    hx[i] = px; hz[i] = pz;
  }
  const r = 6; p.hx = new Float32Array(n); p.hz = new Float32Array(n);
  for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let d = -r; d <= r; d++) { const j = step(p, i, d); a += hx[j]; b += hz[j]; } const l = Math.hypot(a, b) || 1; p.hx[i] = a / l; p.hz[i] = b / l; }
  let sum = 0; for (let k = 0; k < n; k++) { const i = (s0 + k) % n; ph[i] = sum; const a = step(p, i, -2), b = step(p, i, 2), back = side && (p.x[b] - p.x[a]) * p.hx[i] + (p.z[b] - p.z[a]) * p.hz[i] < -.02; sum += (back ? -1 : 1) * v[i] / RATE / stride(v[i]); }
  p.turns = p.cut < 0 ? Math.max(1, Math.round(sum)) : sum; p.press ??= null; if (p.cut < 0) for (let i = 0; i < n; i++) ph[i] *= p.turns / (sum || 1);
  return p;
}
export function at(p, t) {
  const f = ((t % p.len + p.len) % p.len) * RATE, i = Math.floor(f) % p.n, j = step(p, i, 1), w = f - Math.floor(f);
  let q = p.ph[j]; if (p.cut < 0 && j < i) q += p.turns;
  return { x: mix(p.x[i], p.x[j], w), z: mix(p.z[i], p.z[j], w), hx: mix(p.hx[i], p.hx[j], w), hz: mix(p.hz[i], p.hz[j], w), v: mix(p.v[i], p.v[j], w), ph: mix(p.ph[i], q, w), press: p.press ? mix(p.press[i], p.press[j], w) : .3 };
}
/* the way ahead as ground points, `far` metres long */
export function wayAhead(p, t, far, y = .04) { let i = Math.floor(((t % p.len + p.len) % p.len) * RATE) % p.n, sum = 0; const out = [[p.x[i], y, p.z[i]]]; for (let k = 0; k < p.n && sum < far; k++) { const j = step(p, i, 1); if (j === i) break; const a = out.at(-1), d = Math.hypot(p.x[j] - a[0], p.z[j] - a[2]); if (d > .3) { sum += d; out.push([p.x[j], y, p.z[j]]); } i = j; } return out; }
/* where the agent is d seconds later (or earlier), or null when it has left the scene */
export function ahead(p, t, d) {
  if (p.cut >= 0) { const u = ((t * RATE - p.cut) % p.n + p.n) % p.n + d * RATE; if (u < 0 || u > p.n - 2) return null; }
  return at(p, t + d);
}

/* ---- models ---- */
const loader = new GLTFLoader(), store = {};
export const load = (...names) => Promise.all(names.map(n => store[n] ??= loader.loadAsync(new URL(`../models/${n}.glb`, import.meta.url).href).then(g => (store[n].model = g))));
export function model(name, paint = {}, rough = .8) {
  const g = store[name].model, o = clone(g.scene), seen = {};
  o.traverse(m => {
    if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; if (m.isSkinnedMesh) m.frustumCulled = false;
    const k = m.material.name; m.material = seen[k] ??= (() => { const c = m.material.clone(); c.metalness = 0; c.roughness = rough; if (paint[k]) c.color.set(paint[k]); return c; })();
  });
  o.userData.mats = seen; return o;
}

const SKIN = ["#e9b98f", "#c98d62", "#8a5a3b", "#f0c8a4", "#a8714a"], HAIR = ["#2b1d16", "#5a3a22", "#15110f", "#b98a4a", "#7a4a2a"];
const TOPS = ["#d9643a", "#3f7f9f", "#e7b54a", "#6f9a63", "#efe9df", "#8d6ba8", "#2f5c78", "#c4473a"], LEGS = ["#2f4358", "#4a4f57", "#22303c", "#7a6a55", "#39465a"];
const Q = new T.Quaternion(), Q2 = new T.Quaternion(), V = [0, 1, 2, 3, 4, 5, 6].map(() => new T.Vector3());
/* turn bone `b` so that the world direction `from` becomes `to` */
function aim(b, from, to, w) { Q.setFromUnitVectors(from.normalize(), to.normalize()); if (w < 1) Q.slerp(Q2.identity(), 1 - w); b.getWorldQuaternion(Q2); Q.multiply(Q2); b.parent.getWorldQuaternion(Q2).invert(); b.quaternion.copy(Q2.multiply(Q)); b.updateMatrixWorld(true); }
/* two-bone reach: upper joint a, middle joint b, end point c (a bone or a point fixed to b), towards goal; `pole` is where the elbow or knee points */
function bend(a, b, end, goal, pole, w) {
  const [A, B, C, dir, up, E] = V; a.getWorldPosition(A); b.getWorldPosition(B); end(C); const l1 = A.distanceTo(B), l2 = B.distanceTo(C); dir.copy(goal).sub(A); const d = clamp(dir.length(), .05, (l1 + l2) * .995); dir.normalize();
  up.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c); E.copy(A).addScaledVector(dir, l1 * c).addScaledVector(up, l1 * s);
  aim(a, B.sub(A), V[6].copy(E).sub(A), w); b.getWorldPosition(B); end(C); aim(b, C.sub(B), V[6].copy(A).addScaledVector(dir, d).sub(B), w);
}
export class Person {
  constructor(i, look = {}) {
    const kind = this.kind = look.kind || ["casual", "suit", "hoodie", "suit", "casual"][i % 5], skin = SKIN[(look.skin ?? i * 3 + 1) % 5], hair = look.hair || HAIR[(i * 2 + 1) % 5], top = look.top || TOPS[(i * 3) % 8], legs = look.legs || LEGS[(i * 2) % 5];
    const dark = "#" + new T.Color(skin).multiplyScalar(.8).getHexString();
    const paint = kind === "casual" ? { LightBrown: top, LightBlue: legs, Skin: skin, Skin_Darker: dark, Hair: hair, Eyebrows: hair, Red_Dark: "#e8e4dc", White: "#ffffff" }
      : kind === "suit" ? { Black: top, White: "#f6f1e8", Skin: skin, Hair_Blond: hair, Hair_Brown: hair }
      : kind === "hoodie" ? { Purple: top, LightBlue: legs, Skin: skin, Hair: hair, Eyebrows: hair, White: "#ffffff" }
      : kind === "dog" ? { Main: look.top || "#c98a4b", Main_Light: "#f3e6cf" }
      : { Shirt: top, Pants: legs, Skin: skin, Hair: hair, HairBase: hair, Socks: "#ffffff", Shoes: "#e8e4dc" };
    const small = kind === "player" || kind === "sitter"; this.o = model(kind, paint); this.o.scale.setScalar((small ? .425 : 1) * (look.size || mix(.94, 1.04, (i * .37) % 1)));
    this.mixer = new T.AnimationMixer(this.o); this.act = {}; this.seed = i * 1.7;
    for (const c of store[kind].model.animations) { if (this.act[c.name]) continue; const a = this.act[c.name] = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); }
    this.kept = new Map(); this.b = {}; this.o.traverse(o => { if (o.isBone) this.b[o.name.replace(".", "")] = o; });
  }
  set(name, weight, u) { const a = this.act[name]; if (!a) return; a.setEffectiveWeight(weight); a.time = ((u % 1) + 1) % 1 * a.getClip().duration; }
  /* talk and wave are 0 to 1; gait = [walk from, to, run from, to] in m/s */
  place(s, t, talk = 0, wave = 0, gait = [.12, .7, 2.1, 3.4]) {
    for (const [o, p, q] of this.kept.values()) { o.position.copy(p); o.quaternion.copy(q); } this.kept.clear();
    const w = ease(s.v, gait[0], gait[1]), r = ease(s.v, gait[2], gait[3]), A = this.act;
    this.o.position.set(s.x, s.y || 0, s.z); this.o.rotation.y = Math.atan2(s.hx, s.hz);
    if (this.kind === "sitter") { this.set("Sitting", 1, .999); this.mixer.update(0); return; }
    const g = A.Interact ? talk * (1 - w) * ease(Math.sin(t * .8 + this.seed * 2), .1, .7) * .75 : 0, h = A.Wave ? wave * (1 - r) : 0, rest = 1 - h;
    this.set("Idle", (1 - w) * (1 - g) * rest + .0001, (t + this.seed) / A.Idle.getClip().duration); this.set("Walk", w * (1 - r) * rest, s.ph); this.set(A.Gallop ? "Gallop" : "Run", w * r * rest, s.ph); this.set("Interact", g * rest, (t + this.seed) * .5); this.set("Wave", h, t * .6);
    this.mixer.update(0);
  }
  keep(...names) { for (const n of names) { const o = this.b[n]; if (!this.kept.has(n)) this.kept.set(n, [o, o.position.clone(), o.quaternion.clone()]); } }
  /* knees bend and the body comes down by `drop` metres while the feet stay where they are */
  crouch(drop, lean = 0) {
    if (drop < .01 && lean < .01) return; const { b } = this; this.keep("Hips", "Abdomen", "UpperLegL", "UpperLegR", "LowerLegL", "LowerLegR"); this.o.updateMatrixWorld(true); const f = V[5].set(0, 0, 1).applyQuaternion(this.o.getWorldQuaternion(Q)).clone(), feet = ["L", "R"].map(s => { const p = b["Foot" + s].getWorldPosition(new T.Vector3()), own = b["LowerLeg" + s].worldToLocal(p.clone()); return [s, p, own]; });
    const body = b.Hips, p = body.getWorldPosition(new T.Vector3()); p.y -= drop; body.parent.worldToLocal(p); body.position.copy(p); body.updateMatrixWorld(true);
    for (const [s, goal, own] of feet) bend(b["UpperLeg" + s], b["LowerLeg" + s], v => b["LowerLeg" + s].localToWorld(v.copy(own)), goal, f, 1);
    if (lean > .01) { const right = new T.Vector3(f.z, 0, -f.x), q = new T.Quaternion().setFromAxisAngle(right, lean), bone = b.Abdomen, pw = bone.parent.getWorldQuaternion(new T.Quaternion()), w = bone.getWorldQuaternion(new T.Quaternion()); bone.quaternion.copy(pw.invert().multiply(q).multiply(w)); bone.updateMatrixWorld(true); }
  }
  /* one hand goes to a point in the world */
  reach(side, x, y, z, w = 1) {
    if (w < .02) return; const { b } = this, hand = b["Palm" + side] || b["Wrist" + side], out = side === "L" ? 1 : -1; this.keep("UpperArm" + side, "LowerArm" + side); this.o.updateMatrixWorld(true);
    const h = this.o.rotation.y, pole = new T.Vector3(Math.cos(h) * out * .5 - Math.sin(h) * .5, -.8, -Math.sin(h) * out * .5 - Math.cos(h) * .5); bend(b["UpperArm" + side], b["LowerArm" + side], v => hand.getWorldPosition(v), new T.Vector3(x, y, z), pole, Math.min(1, w));
  }
}

export const mat = (color, rough = .85, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...more });
export function add(parent, geo, m, x = 0, y = 0, z = 0, shadow = true) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; }
export const box = (p, w, h, d, m, x, y, z, s) => add(p, new T.BoxGeometry(w, h, d), m, x, y, z, s);

/* a sidewalk robot with a lidar on a mast */
export function robot(color = "#f4f1ea") {
  const g = new T.Group(), body = mat(color, .4), dark = mat("#1d2933", .5), glow = new T.MeshBasicMaterial({ color: "#63e6ff" });
  const shell = add(g, new T.CapsuleGeometry(.3, .5, 6, 20), body, 0, .52, 0); shell.rotation.x = Math.PI / 2; shell.scale.set(1, 1, .8);
  box(g, .5, .12, .9, dark, 0, .3, 0); box(g, .42, .2, .06, dark, 0, .58, .52).rotation.x = -.25;
  for (const x of [-.09, .09]) { const e = add(g, new T.SphereGeometry(.035, 12, 10), glow, x, .6, .56, false); e.scale.y = 1.4; }
  const wheels = []; for (const x of [-.31, .31]) for (const z of [-.3, .3]) { const w = add(g, new T.CylinderGeometry(.17, .17, .1, 20), dark, x, .17, z); w.rotation.z = Math.PI / 2; wheels.push(w); }
  add(g, new T.CylinderGeometry(.025, .025, .5, 10), dark, 0, .98, -.15); add(g, new T.CylinderGeometry(.1, .1, .13, 20), dark, 0, 1.27, -.15); add(g, new T.CylinderGeometry(.103, .103, .035, 20), glow, 0, 1.27, -.15, false);
  g.userData.wheels = wheels; return g;
}
export function put(o, s) { o.position.set(s.x, 0, s.z); o.rotation.y = Math.atan2(s.hx, s.hz); }

export function tree(x, z, s = 2, green = "#6f9b52") { const o = model("tree", { Green: green, Wood: "#6b4a35" }); o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = x * 7 + z; return o; }
export function house(kind, wall, x, z, turn = 0, s = 6.6) { const o = model(kind, { _defaultMat: wall, border: "#f1e9da", door: ["#3f5a66", "#7c4a35", "#4d6354"][Math.abs(Math.round(x + z)) % 3], window: "#8fb6cc", roof: "#5d7a68" }); o.position.set(x, 0, z); o.rotation.y = turn; o.scale.setScalar(s); o.userData.mats.window && (o.userData.mats.window.roughness = .15); return o; }
export function lamp(x, z, turn = 0) { const o = model("lamp"); o.position.set(x, 0, z); o.scale.setScalar(.75); o.rotation.y = turn; return o; }
export function bench(p, x, z, turn = 0) { const g = new T.Group(), wood = mat("#a8703f"), iron = mat("#39444c"); for (const d of [-.14, .06, .26]) box(g, 1.7, .05, .16, wood, 0, .45, d); box(g, 1.7, .3, .05, wood, 0, .72, -.24); for (const d of [-.7, .7]) box(g, .07, .45, .5, iron, d, .22, .04); g.position.set(x, 0, z); g.rotation.y = turn; p.add(g); }
export function table(p, x, z, color) { const g = new T.Group(), iron = mat("#e9e4da", .5); add(g, new T.CylinderGeometry(.5, .5, .05, 28), iron, 0, .74, 0); add(g, new T.CylinderGeometry(.04, .04, 2.5, 10), iron, 0, 1.25, 0); add(g, new T.CylinderGeometry(.28, .32, .05, 24), iron, 0, .03, 0); if (color) add(g, new T.ConeGeometry(1.45, .55, 8), mat(color, .9, { flatShading: true }), 0, 2.55, 0); g.position.set(x, 0, z); p.add(g); }

/* ---- ground textures, drawn once on a canvas ---- */
export function ground(w, d, px, draw, rough = .9, tone = "#cfcac4") {
  const c = document.createElement("canvas"); c.width = Math.round(w * px); c.height = Math.round(d * px); const g = c.getContext("2d"); g.scale(px, px); draw(g, w, d);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: t, color: tone, roughness: rough, metalness: 0 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}
export function tiles(g, w, d, tw, th, colors, joint, seed = 7) {
  const r = dice(seed); g.fillStyle = joint; g.fillRect(0, 0, w, d);
  for (let y = 0, row = 0; y < d; y += th, row++) for (let x = -(row % 2) * tw / 2; x < w; x += tw) { g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(x + .015, y + .015, tw - .03, th - .03); }
}
export function speckle(g, w, d, n, colors, size, seed = 3) { const r = dice(seed); for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(r() * w, r() * d, size, size); } }

/* ---- everything drawn on top: trails, forecasts, links, boxes ---- */
export class Ink {
  constructor(max = 45000) {
    this.max = max; this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.n = 0; this.cols = {}; this.eye = new T.Vector3();
    const g = this.g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("color", new T.BufferAttribute(this.c, 4).setUsage(T.DynamicDrawUsage));
    this.o = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); this.o.frustumCulled = false; this.o.renderOrder = 5;
  }
  start(cam) { this.n = 0; this.eye.copy(cam.position); }
  end() { this.g.setDrawRange(0, this.n); for (const k of ["position", "color"]) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
  v(x, y, z, c, a) { if (this.n >= this.max) return; const i = this.n++; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.c[i * 4] = c.r; this.c[i * 4 + 1] = c.g; this.c[i * 4 + 2] = c.b; this.c[i * 4 + 3] = a; }
  col(c) { return this.cols[c] ??= new T.Color(c); }
  /* a band through points [x, y, z]; flat on the ground, or facing the camera when `face` is set */
  band(pts, w0, w1, color, a0, a1, face = false) {
    const c = this.col(color), n = pts.length; let L = null;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], u = i / (n - 1), w = mix(w0, w1, u) / 2, tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; let sx, sy, sz;
      if (face) { const ex = this.eye.x - p[0], ey = this.eye.y - p[1], ez = this.eye.z - p[2]; sx = ty * ez - tz * ey; sy = tz * ex - tx * ez; sz = tx * ey - ty * ex; } else { sx = -tz; sy = 0; sz = tx; }
      const l = Math.hypot(sx, sy, sz) || 1; sx *= w / l; sy *= w / l; sz *= w / l;
      const R = [p[0] + sx, p[1] + sy, p[2] + sz, p[0] - sx, p[1] - sy, p[2] - sz, mix(a0, a1, u)];
      if (L) { this.v(L[0], L[1], L[2], c, L[6]); this.v(L[3], L[4], L[5], c, L[6]); this.v(R[0], R[1], R[2], c, R[6]); this.v(R[0], R[1], R[2], c, R[6]); this.v(L[3], L[4], L[5], c, L[6]); this.v(R[3], R[4], R[5], c, R[6]); }
      L = R;
    }
  }
  disc(x, y, z, r, color, a, inner = 0, edge = a) { const c = this.col(color), N = r > .4 ? 40 : 10; for (let i = 0; i < N; i++) { const p = i / N * 6.2832, q = (i + 1) / N * 6.2832, cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q); this.v(x + cp * inner, y, z + sp * inner, c, a); this.v(x + cp * r, y, z + sp * r, c, edge); this.v(x + cq * r, y, z + sq * r, c, edge); if (inner) { this.v(x + cp * inner, y, z + sp * inner, c, a); this.v(x + cq * r, y, z + sq * r, c, edge); this.v(x + cq * inner, y, z + sq * inner, c, a); } } }
  line(a, b, w, color, al) { this.band([a, b], w, w, color, al, al, true); }
  ball(x, y, z, r, color, a) {
    const c = this.col(color), ex = this.eye.x - x, ey = this.eye.y - y, ez = this.eye.z - z, l = Math.hypot(ex, ez) || 1, L = Math.hypot(ex, ey, ez), rx = ez / l, rz = -ex / l, ux = -ex * ey / l / L, uy = l / L, uz = -ez * ey / l / L, P = q => { const s = Math.sin(q) * r / 2, k = Math.cos(q) * r / 2; this.v(x + rx * k + ux * s, y + uy * s, z + rz * k + uz * s, c, a); };
    for (let i = 0; i < 12; i++) { this.v(x, y, z, c, a); P(i * .5236); P((i + 1) * .5236); }
  }
  /* detection box around an agent */
  cage(s, w, h, d, color, a) {
    const f = (u, v) => [s.x + s.hz * u + s.hx * v, s.z - s.hx * u + s.hz * v], q = [[-w, -d], [w, -d], [w, d], [-w, d]].map(e => f(e[0] / 2, e[1] / 2));
    for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4]; this.line([p[0], .04, p[1]], [r[0], .04, r[1]], .024, color, a); this.line([p[0], h, p[1]], [r[0], h, r[1]], .024, color, a); this.line([p[0], .04, p[1]], [p[0], h, p[1]], .024, color, a); }
  }
  /* past path, the most likely future as dots, and other futures around it.
     The spread grows when somebody comes close, and the weights keep moving. */
  forecast(p, t, color, sec = 2.4, { fan = 1, w = .16, past = 1.5, y = .035, seed = 0 } = {}) {
    const now = at(p, t), back = [[now.x, y, now.z]]; for (let d = .15; d <= past; d += .15) { const q = ahead(p, t, -d); if (!q) break; back.push([q.x, y, q.z]); }
    if (back.length > 2) this.band(back, w * 1.3, w * .3, color, .6, 0);
    const N = 10, f = [], was = ahead(p, t, -.4) || now, cx = (now.x - was.x) / .4, cz = (now.z - was.z) / .4, doubt = clamp(.3 + now.press * 1.3);
    for (let i = 1; i <= N; i++) { const d = sec * i / N, q = ahead(p, t, d); if (!q) break; const g = .5 * (i / N) * doubt; f.push([mix(q.x, now.x + cx * d, g), mix(q.z, now.z + cz * d, g)]); }      /* a model leans on the present speed */
    if (f.length < 4) return; const e = f.at(-1), far = Math.hypot(e[0] - now.x, e[1] - now.z), on = ease(far, .4, 1.4); if (on < .02) return;
    if (fan) for (let k = 0; k < 6; k++) {
      const s = seed * 2.3 + k * 1.9, aim = ((k - 2.5) / 2.5 * (.2 + .5 * doubt) + .1 * Math.sin(t * 1.5 + s) + .07 * Math.sin(t * 2.7 + s * 2)) * fan, fast = 1 + .16 * Math.sin(t * 1.1 + s * 1.7), chance = .3 + .7 * (.5 + .5 * Math.sin(t * .9 + s)) ** 2, pts = [[now.x, y, now.z]];
      f.forEach(([x, z], i) => { const u = (i + 1) / N, g = aim * u ** 1.25, dx = (x - now.x) * mix(1, fast, u), dz = (z - now.z) * mix(1, fast, u); pts.push([now.x + dx * Math.cos(g) - dz * Math.sin(g), y - .008, now.z + dx * Math.sin(g) + dz * Math.cos(g)]); });
      this.band(pts, w * .45, w * (.7 + 1.3 * chance), color, .6 * on * chance, .05);
    }
    f.forEach(([x, z], i) => this.disc(x, y + .006, z, w * mix(.62, .42, i / N), color, on * mix(1, .55, i / N)));
  }
  /* influence between two people: a curved line on the ground, thicker when it matters more; dots run from b to a */
  tie(a, b, w, color, t, wide = .22) {
    if (w < .03) return; const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, bow = Math.min(.5, d * .13), pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, k = Math.sin(u * Math.PI) * bow; pts.push([mix(b.x, a.x, u) + (b.z - a.z) / d * k, .045, mix(b.z, a.z, u) - (b.x - a.x) / d * k]); } this.band(pts, wide * (.25 + .75 * w), wide * (.25 + .75 * w), color, .35 + .6 * w, .35 + .6 * w); for (const k of [0, .5]) { const e = pts[Math.floor(((t * .7 + k) % 1) * 14)]; this.disc(e[0], .055, e[2], wide * .42, "#ffffff", w); }
  }
  dashes(x1, z1, x2, z2, w, color, a, y = .04) { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(L / .42); for (let i = 0; i < n; i++) { const p = i / n, q = p + .55 / n; this.band([[mix(x1, x2, p), y, mix(z1, z2, p)], [mix(x1, x2, q), y, mix(z1, z2, q)]], w, w, color, a, a); } }
  /* where p would be now if it had kept its old speed and direction */
  oldPlan(p, t, color, ago = 1.7, sec = 4.6, w = .1) { const q = ahead(p, t, -ago), u = ahead(p, t, -ago - .35), now = at(p, t); if (!q || !u) return; const vx = (q.x - u.x) / .35, vz = (q.z - u.z) / .35, off = ease(Math.hypot(q.x + vx * ago - now.x, q.z + vz * ago - now.z), .18, .5); if (off > .02 && Math.hypot(vx, vz) > .5) this.dashes(q.x, q.z, q.x + vx * sec, q.z + vz * sec, w, color, off * .8); return off; }
  /* a planned route on the ground with moving arrows */
  route(pts, w, color, a, t) {
    this.band(pts, w, w, color, a * .45, a * .3); let run = -(t * 1.6 % 1.6); for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], L = Math.hypot(q[0] - p[0], q[2] - p[2]); if (L < .001) continue; const dx = (q[0] - p[0]) / L, dz = (q[2] - p[2]) / L; while (run < L) { if (run >= 0) { const x = p[0] + dx * run, z = p[2] + dz * run, c = this.col("#ffffff"), y = p[1] + .012, h = w * .34, A = a * .95 * (1 - i / pts.length * .6); this.v(x + dx * h, y, z + dz * h, c, A); this.v(x - dx * h - dz * h, y, z - dz * h + dx * h, c, A); this.v(x - dx * h * .3, y, z - dz * h * .3, c, A); this.v(x + dx * h, y, z + dz * h, c, A); this.v(x - dx * h + dz * h, y, z - dz * h - dx * h, c, A); this.v(x - dx * h * .3, y, z - dz * h * .3, c, A); } run += 1.6; } run -= L; }
  }
}

/* how much b matters to a right now, 0 to 1: people on a collision course soon count most, people far away do not count */
export function influence(a, b) {
  const wx = b.x - a.x, wz = b.z - a.z, d = Math.hypot(wx, wz), vx = b.hx * b.v - a.hx * a.v, vz = b.hz * b.v - a.hz * a.v, q = vx * vx + vz * vz, s = q < .05 ? 0 : clamp(-(wx * vx + wz * vz) / q, 0, 4), miss = Math.hypot(wx + vx * s, wz + vz * s); return Math.exp(-((miss / 1.4) ** 2)) * Math.exp(-s / 2.4) * (1 - ease(d, 5, 7.5));
}
/* a label that stays for at least `min` seconds, so that it does not flicker */
export function steady(min = 1.3) { let now = "", since = -9; return (text, t) => { if (text !== now && (t - since > min || t < since)) { now = text; since = t; } return now; }; }
/* a value that moves slowly towards its goal; one value per key */
export function slowly(rate = 3) { const v = {}; let last = 0, dt = 0; return { step: t => { dt = t - last; last = t; }, get: (k, goal) => (v[k] = dt < 0 || dt > .5 ? goal : mix(v[k] ?? 0, goal, Math.min(1, dt * rate))) }; }

/* lidar: rays reach the floor in rings, and stop at whoever stands in the way */
export class Lidar {
  constructor(rings = [2, 3, 4.2, 5.8, 7.8, 10.2], per = 200, top = 1.3) {
    this.rings = rings; this.per = per; this.top = top; const g = new T.BufferGeometry(); this.p = new Float32Array(rings.length * per * 3); g.setAttribute("position", new T.BufferAttribute(this.p, 3));
    this.o = new T.Points(g, new T.PointsMaterial({ color: "#35d3f2", size: .075, transparent: true, opacity: .9, toneMapped: false })); this.o.frustumCulled = false;
  }
  scan(s, t, bodies) {
    let k = 0; const { per, top, p } = this;
    for (const R0 of this.rings) { const R = R0 * (1 + .03 * Math.sin(t * 2 + R0)); for (let i = 0; i < per; i++) {
      const a = i / per * 6.28319 + t * .25, dx = Math.cos(a), dz = Math.sin(a); let d = R;
      for (const [bx, bz, r] of bodies) { const ux = bx - s.x, uz = bz - s.z, along = ux * dx + uz * dz; if (along < .3 || along > d + r) continue; const off = Math.abs(ux * dz - uz * dx); if (off < r) d = Math.min(d, along - Math.sqrt(r * r - off * off)); }
      p[k++] = s.x + dx * d; p[k++] = Math.max(.05, top * (1 - d / R)); p[k++] = s.z + dz * d;
    } }
    this.o.geometry.attributes.position.needsUpdate = true;
  }
}

/* a dome with a soft sky; `low` is the colour at the horizon */
export function sky(scene, high, low, clouds = true) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"), l = g.createLinearGradient(0, 60, 0, 262); l.addColorStop(0, high); l.addColorStop(1, low); g.fillStyle = l; g.fillRect(0, 0, 1024, 512);
  if (clouds) { const r = dice(21); for (let i = 0; i < 34; i++) { const x = r() * 1024, y = 120 + r() * 100, s = 18 + r() * 34; for (let k = 0; k < 9; k++) { const a = x + (r() - .5) * s * 4, b = y + (r() - .5) * s * .5, q = s * (.4 + r() * .5), h = g.createRadialGradient(a, b, 0, a, b, q); h.addColorStop(0, "rgba(255,255,255,.34)"); h.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = h; g.fillRect(a - q, b - q, 2 * q, 2 * q); } } }
  const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; const o = new T.Mesh(new T.SphereGeometry(150, 32, 20), new T.MeshBasicMaterial({ map: m, side: T.BackSide, fog: false, toneMapped: false, depthWrite: false })); o.renderOrder = -1; scene.add(o); return o;
}
