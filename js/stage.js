/* Runs the scene in the research frame: 3D scenes from worlds.js, drawings from wear.js. */
import * as T from "three";
import { RoomEnvironment } from "./lib/environments/RoomEnvironment.js";
import { Ink } from "./kit.js";
import * as W from "./worlds.js";
import { sports } from "./sport.js";
import { clearance, carGap } from "./crowd.js";
import { drawModel, drawDay } from "./wear.js";

const box = document.getElementById("stage"), flat = document.getElementById("over"), pen = flat.getContext("2d"), wait = document.getElementById("wait");
const cv = document.getElementById("view"), makers = { sports, street: W.street, robot: W.robotHall, driving: W.driving, social: W.social, day: W.campus }, made = {};
let gl = null, cam, ink, env;
try {
  gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02;
  cam = new T.PerspectiveCamera(35, 2, .5, 220); ink = new Ink(); env = new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture;
} catch (e) { gl = null; }

let name = null, now = null, t = 0, last = 0, seen = false, W0 = 0, H0 = 0, sharp = Math.min(devicePixelRatio || 1, 1.75), slow = 0, turn = 0, aim = 0, fade = 1, raf = 0;
const START = { sports: 1, street: 3, robot: 4, driving: 6.2, social: 2, model: 2.5, day: 17 };

function size() {
  const r = box.getBoundingClientRect(); W0 = Math.round(r.width); H0 = Math.round(r.height); if (!W0) return;
  if (gl) { gl.setPixelRatio(sharp); gl.setSize(W0, H0, false); }
  const d = Math.min(devicePixelRatio || 1, 2); flat.width = W0 * d; flat.height = H0 * d; pen.setTransform(d, 0, 0, d, 0, 0);
}
function draw() {
  if (!W0 || !name) return; pen.clearRect(0, 0, W0, H0);
  if (name === "model") return drawModel(pen, W0, H0, t);
  if (!now) return;
  const u = now.len ? t % now.len : t, [p, q, fov] = now.view(u), a = W0 / H0, far = Math.min(1.75, Math.max(1, 1.72 / a) ** .8);
  const g = turn + Math.sin(t * .16) * .05, dx = (p[0] - q[0]) * far, dz = (p[2] - q[2]) * far; cam.aspect = a; cam.fov = fov; cam.position.set(q[0] + dx * Math.cos(g) + dz * Math.sin(g), q[1] + (p[1] - q[1]) * far, q[2] - dx * Math.sin(g) + dz * Math.cos(g)); cam.lookAt(...q); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  ink.start(cam); const tags = now.tick(u, ink) || []; ink.end(); now.scene.add(ink.o); gl.render(now.scene, cam);
  taken = []; tags.forEach(tag); now.over?.(pen, W0, H0, u);
  if (name === "day") drawDay(pen, W0, H0, u, now.story);
  const edge = now.cut ? Math.min(u, now.len - u) : 9, shade = Math.max(1 - edge / .5, 1 - fade); if (shade > 0) { pen.fillStyle = `rgba(20,30,38,${Math.min(1, shade)})`; pen.fillRect(0, 0, W0, H0); }
}
/* small labels above people in the scene; a label moves up when another one is in its place */
const spot = new T.Vector3(); let taken = [];
function tag({ x, y, z, text, dot, soft = 1 }) {
  if (!text || soft < .02) return; spot.set(x, y, z).project(cam); if (spot.z > 1 || Math.abs(spot.x) > 1.05) return; const small = W0 < 700, f = small ? 13 : 14.5, h = f + 13, D = dot ? 15 : 0; pen.save(); pen.globalAlpha = Math.min(1, soft); pen.font = `600 ${f}px "Figtree", system-ui, sans-serif`; pen.textBaseline = "middle"; pen.textAlign = "left"; const w = pen.measureText(text).width + 20 + D, sx = (spot.x + 1) / 2 * W0; let px = Math.max(6, Math.min(W0 - w - 6, sx - w / 2)), py = Math.max(6, (1 - spot.y) / 2 * H0 - h - 8);
  /* stay clear of the small views in the corners */
  for (const [X, Y, A, B] of now.frames?.(W0) || []) if (px < X + A + 6 && px + w + 6 > X && py < Y + B + 6 && py + h + 6 > Y) { if (W0 < 900) py = Y + B + 8; else px = X < W0 / 2 ? X + A + 8 : X - w - 8; }
  for (let k = 0; k < 4; k++) { const hit = taken.find(b => px < b[0] + b[2] + 4 && px + w + 4 > b[0] && py < b[1] + b[3] + 4 && py + h + 4 > b[1]); if (!hit) break; py = Math.max(6, hit[1] - h - 6); } taken.push([px, py, w, h]);
  pen.shadowColor = "rgba(12,24,32,.35)"; pen.shadowBlur = 10; pen.shadowOffsetY = 3; pen.fillStyle = "rgba(18,35,44,.92)"; pen.beginPath(); pen.roundRect(px, py, w, h, h / 2); pen.fill(); const cx = Math.max(px + 14, Math.min(px + w - 14, sx)); pen.beginPath(); pen.moveTo(cx - 6, py + h - 1); pen.lineTo(cx + 6, py + h - 1); pen.lineTo(cx, py + h + 7); pen.fill(); pen.shadowColor = "transparent"; if (dot) { pen.fillStyle = dot; pen.beginPath(); pen.arc(px + 15, py + h / 2, 5, 0, 7); pen.fill(); } pen.fillStyle = "#ffffff"; pen.fillText(text, px + 10 + D, py + h / 2 + .5); pen.restore();
}
function loop(ms) {
  if (!seen || !window.motion.on || document.hidden) { last = 0; return; }
  const dt = last ? Math.min(.1, (ms - last) / 1000) : 0; last = ms; t += dt; now?.move?.(now.len ? t % now.len : t, dt); fade = Math.min(1, fade + dt * 2.5); turn += (aim - turn) * Math.min(1, dt * 8);
  if (now && dt > .034) { if (++slow > 40 && sharp > .8) { sharp = Math.max(.75, sharp * .8); slow = 0; size(); } } else slow = Math.max(0, slow - 1);     /* fewer pixels on slow machines */
  draw(); raf = requestAnimationFrame(loop);
}
function wake() { cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(ms => { draw(); loop(ms); }); }

export async function show(next) {
  if (next === name) return; name = next; t = START[next]; now = null; fade = window.motion.on ? 0 : 1; turn = aim = 0; box.dataset.scene = next; wait.hidden = true;
  if (next !== "model") {
    if (!gl) { wait.hidden = false; wait.textContent = "This scene needs WebGL, which is switched off in this browser."; return; }
    wait.textContent = "Loading the scene"; const timer = setTimeout(() => { if (name === next) wait.hidden = false; }, 250);
    try { const s = await (made[next] ??= makers[next]()); if (!s.scene.environment) { s.scene.environment = env; s.scene.environmentIntensity = .35; } if (name !== next) return; now = s; s.jump?.(t); wait.hidden = true; }
    catch (e) { made[next] = null; if (name === next) { wait.hidden = false; wait.textContent = "The scene did not load. Please reload the page."; } console.error(e); return; } finally { clearTimeout(timer); }
  }
  wake();
}
/* drag sideways to look around */
let from = null; box.addEventListener("pointerdown", e => { if (name === "model" || e.target.closest("button")) return; from = [e.clientX, aim]; box.setPointerCapture(e.pointerId); });
box.addEventListener("pointermove", e => { if (!from) return; aim = Math.max(-.7, Math.min(.7, from[1] - (e.clientX - from[0]) / W0 * 1.6)); if (!window.motion.on) { turn = aim; draw(); } });
for (const k of ["pointerup", "pointercancel"]) box.addEventListener(k, () => { from = null; });
new ResizeObserver(() => { size(); draw(); }).observe(box);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(box);
addEventListener("motion", wake); document.addEventListener("visibilitychange", wake); document.fonts?.ready.then(() => draw());
/* console helper: stage.still("sports", 5) draws one moment */
window.stage = { show, clear: () => now?.paths && [clearance(now.paths), now.cars && carGap(now.cars, now.paths), now.cars && carGap(now.cars.slice(0, 1), now.cars.slice(1))], still: async (n, s) => { await show(n); t = s; fade = 1; now?.jump?.(s); draw(); }, info: () => ({ name, t, sharp, calls: gl?.info.render.calls, triangles: gl?.info.render.triangles, verts: ink?.n }), tick: () => { t += .05; const a = performance.now(); if (now) { ink.start(cam); now.tick(t % now.len, ink); ink.end(); } return performance.now() - a; } };
