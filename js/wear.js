/* Flat drawings: the wearable foundation model, and the watch and timeline of the school day.
   All signals and numbers here are drawn examples, not data. */
import { DAY } from "./worlds.js";
import { clamp, ease, mix } from "./kit.js";

const INK = "#eef4f6", DIM = "#a9bcc6", CARD = "#1b3340", LINE = "#35525f", HOT = "#ff7a59", FONT = '"Figtree", system-ui, sans-serif';
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const bump = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
const beat = u => { u -= Math.floor(u); return bump(u, .22, .085) + .42 * bump(u, .5, .11) - .12; };
const text = (c, s, x, y, size = 14, color = INK, weight = 500, align = "left") => { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.fillText(s, x, y); };
const plate = (c, x, y, w, h, r, fill, edge) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (edge) { c.strokeStyle = edge; c.lineWidth = 1; c.stroke(); } };
const stroke = (c, color, w, from, to, f, gap = 1.5) => { c.beginPath(); for (let x = from; x <= to; x += gap) c.lineTo(x, f(x)); c.strokeStyle = color; c.lineWidth = w; c.lineJoin = c.lineCap = "round"; c.stroke(); };

/* the five inputs; f draws the signal between two x positions, u(x) is time along the signal */
const CHANNELS = [
  { name: "PPG", note: "heart rate", color: "#ff7a59", f: (c, a, b, y, h, u) => stroke(c, "#ff7a59", 2, a, b, x => y - (beat(u(x) / 34) - .35) * h * .72) },
  { name: "ACC", note: "movement", color: "#57c4ec", f: (c, a, b, y, h, u) => ["#57c4ec", "#8ddcf5", "#3b93b8"].forEach((k, i) => stroke(c, k, 1.6, a, b, x => { const s = u(x), g = .16 + .84 * ease(Math.sin(s / 90 + 1), -.1, .5); return y + (i - 1) * h * .17 + Math.sin(s / (3.6 + i) + i * 2) * Math.sin(s / 11 + i) * h * .24 * g; })) },
  { name: "EDA", note: "skin response", color: "#f6c453", f: (c, a, b, y, h, u) => stroke(c, "#f6c453", 2, a, b, x => { const s = u(x) / 120, k = s - Math.floor(s); return y + h * .26 - h * .62 * (k < .12 ? ease(k, 0, .12) : Math.exp(-(k - .12) * 4.4)) * (.6 + .4 * hash(Math.floor(s))); }) },
  { name: "EMA", note: "short questions", color: "#a6dd7a", f: (c, a, b, y, h, u) => { const v = Math.floor(hash(Math.round(u(a)), 4) * 5), m = (a + b) / 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(m + (i - 2) * 9, y, i === v ? 5.5 : 2.2, 0, 7); c.fillStyle = i === v ? "#a6dd7a" : "#577a5b"; c.fill(); } } },
  { name: "Bluetooth", note: "who is near", color: "#93a5ff", f: (c, a, b, y, h, u) => { for (let r = 0; r < 4; r++) for (let k = Math.floor(u(a) / 11); k <= Math.ceil(u(b) / 11); k++) { const x = a + (k * 11 - u(a)); if (x < a || x > b - 8) continue; const on = Math.sin(k / (3.2 + r) + r * 2.1) > .15; c.fillStyle = on ? "#93a5ff" : "#2c4660"; c.globalAlpha *= on ? .55 + .45 * hash(k, r) : 1; c.fillRect(x, y - h * .36 + r * h * .19, 8, h * .13); c.globalAlpha = 1; } } }];

const icons = [
  (c, k) => { c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-11, -2, -6, -10, 0, -4); c.bezierCurveTo(6, -10, 11, -2, 0, 6); c.fillStyle = k; c.fill(); },
  (c, k) => { c.strokeStyle = k; c.lineWidth = 2; for (const a of [-1.57, .52, 2.62]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); c.stroke(); c.beginPath(); c.arc(Math.cos(a) * 8, Math.sin(a) * 8, 2, 0, 7); c.fillStyle = k; c.fill(); } },
  (c, k) => { c.beginPath(); c.moveTo(0, -8); c.bezierCurveTo(8, 1, 6, 7, 0, 7); c.bezierCurveTo(-6, 7, -8, 1, 0, -8); c.fillStyle = k; c.fill(); },
  (c, k) => { plate(c, -5, -8, 10, 16, 2.5, null); c.strokeStyle = k; c.lineWidth = 2; c.stroke(); c.fillStyle = k; c.fillRect(-2, 4, 4, 1.6); },
  (c, k) => { c.beginPath(); c.moveTo(-5, -4); c.lineTo(5, 4); c.lineTo(0, 8); c.lineTo(0, -8); c.lineTo(5, -4); c.lineTo(-5, 4); c.strokeStyle = k; c.lineWidth = 2; c.lineJoin = "round"; c.stroke(); }];

/* a smartwatch, 150 by 180 without the strap; `screen` draws on a 126 by 156 display */
function device(c, x, y, s, screen, strap = 1) {
  c.save(); c.translate(x, y); c.scale(s, s); const band = (y0, y1, w0, w1) => { const g = c.createLinearGradient(20, 0, 130, 0); g.addColorStop(0, "#1f4358"); g.addColorStop(.25, "#3f7896"); g.addColorStop(.7, "#2f5c78"); g.addColorStop(1, "#183747"); c.fillStyle = g; c.beginPath(); c.moveTo(75 - w0, y0); c.lineTo(75 + w0, y0); c.lineTo(75 + w1, y1); c.lineTo(75 - w1, y1); c.fill(); };
  c.shadowColor = "rgba(6,14,20,.45)"; c.shadowBlur = 22; c.shadowOffsetY = 9; if (strap) { band(12, -58 * strap, 55, 44); band(168, 180 + 58 * strap, 55, 44); c.shadowColor = "transparent"; c.fillStyle = "#152f3d"; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(75, 198 + i * 15, 4.5, 2.6, 0, 0, 7); if (180 + 58 * strap > 204 + i * 15) c.fill(); } }
  c.shadowColor = "rgba(6,14,20,.45)"; const g = c.createLinearGradient(0, 0, 150, 180); g.addColorStop(0, "#e9eef1"); g.addColorStop(.35, "#9aa7af"); g.addColorStop(.65, "#5e6a72"); g.addColorStop(1, "#c3ccd1"); plate(c, 0, 0, 150, 180, 42, g); c.shadowColor = "transparent"; const k = c.createLinearGradient(0, 48, 0, 82); k.addColorStop(0, "#75828a"); k.addColorStop(.5, "#dfe5e8"); k.addColorStop(1, "#6a767e"); plate(c, 149, 48, 8, 34, 4, k); plate(c, 149, 100, 4, 34, 2, "#7d8a92");
  plate(c, 4, 4, 142, 172, 38, "#05090c"); c.save(); c.beginPath(); c.roundRect(10, 10, 130, 160, 33); c.clip(); c.translate(12, 12); screen(c); c.restore(); const l = c.createLinearGradient(10, 10, 120, 130); l.addColorStop(0, "rgba(255,255,255,.16)"); l.addColorStop(.42, "rgba(255,255,255,.03)"); l.addColorStop(.43, "rgba(255,255,255,0)"); plate(c, 10, 10, 130, 160, 33, l); c.restore();
}
/* time, heart, steps and people near */
function dial(c, time, bpm, near, t, move = .6) {
  text(c, time, 63, 32, 32, "#fff", 600, "center"); const k = 1 + .2 * Math.max(0, beat(t * bpm / 60)); c.save(); c.translate(25, 67); c.scale(k * 1.15, k * 1.15); icons[0](c, HOT); c.restore(); text(c, String(bpm), 42, 67, 20, "#fff", 600); text(c, "bpm", 75, 69, 13.5, "#a9bcc6"); stroke(c, HOT, 1.8, 14, 112, x => 92 - beat((x + t * 42) / 34) * 11, 1); c.save(); c.translate(25, 119); icons[4](c, "#a5b4ff"); c.restore(); text(c, `${near} near`, 42, 120, 17, "#fff", 600); plate(c, 14, 139, 98, 6, 3, "#25414f"); plate(c, 14, 139, 98 * clamp(move), 6, 3, "#57c4ec");
}
const PW = 34, SPEED = 17;
/* a running signal inside a plate */
function trace(c, r, x, y, w, h, t) { const ch = CHANNELS[r]; plate(c, x, y - h / 2, w, h, 9, CARD, LINE); c.save(); c.beginPath(); c.roundRect(x + 2, y - h / 2, w - 4, h, 9); c.clip(); if (r === 3) { const k = Math.floor(t / 1.6), g = ease(t / 1.6 - k, 0, .3), n = Math.max(1, Math.floor(w / 62)); for (let i = -1; i < n; i++) { const X = x + (i + g) * w / n + 4, v = Math.floor(hash(k - i, 4) * 5); c.beginPath(); for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(X + w / n / 2 - 4 + (q - 2) * 10, y, q === v ? 5.5 : 2.4, 0, 7); c.fillStyle = q === v ? "#a6dd7a" : "#577a5b"; c.fill(); } } } else ch.f(c, x + 5, x + w - 5, y, h, q => 9000 + q - x - t * SPEED * 1.4); c.restore(); }
/* each piece of signal becomes a token: a small vector of numbers */
function tokens(c, r, x0, x1, y, h, t) {
  const go = t * SPEED; c.save(); c.beginPath(); c.rect(x0, y - h / 2 - 2, x1 - x0, h + 4); c.clip(); for (let k = Math.floor((x0 - go) / PW) - 1; k <= Math.ceil((x1 - go) / PW); k++) { const x = k * PW + go + 3, w = PW - 6, s = clamp(Math.min(x - x0 + 14, x1 - x - w + 14) / 14); if (s <= 0) continue; c.globalAlpha = s; plate(c, x, y - h / 2, w, h, 7, CHANNELS[r].color); for (let q = 0; q < 4; q++) { c.fillStyle = "#12232c"; c.globalAlpha = s * (.12 + .62 * hash(k * 5 + q, r)); c.fillRect(x + 6, y - h / 2 + 6 + q * (h - 12) / 4, w - 12, (h - 12) / 4 - 1.6); } } c.restore(); c.globalAlpha = 1;
}
/* the encoder block of a Transformer, read from bottom to top */
function transformer(c, x, y, w, h, t) {
  const cx = x + w * .53, bw = w * .72, L = cx - bw / 2, arrow = (y1, y2) => { c.beginPath(); c.moveTo(cx, y1); c.lineTo(cx, y2 + 4); c.strokeStyle = "#c9d8df"; c.lineWidth = 1.8; c.stroke(); c.beginPath(); c.moveTo(cx - 4.5, y2 + 7); c.lineTo(cx, y2); c.lineTo(cx + 4.5, y2 + 7); c.fillStyle = "#c9d8df"; c.fill(); };
  const u = h / 420, eh = 36 * u, bot = y + h, emb = bot - eh, plus = emb - 28 * u, top = y + 18 * u, base = plus - 26 * u, H = base - top, ah = H * .375, nh = 27 * u, fh = 40 * u, gap = (H - 26 * u - ah - 2 * nh - fh - 22 * u) / 2, dark = "#12232c";
  plate(c, x, top, w, H, 18, "#1d3a49", "#4d7183"); const a0 = base - 26 * u - ah, n1 = a0 - 6 * u - nh, f0 = n1 - gap - fh, n2 = f0 - 6 * u - nh, wave = (t * .42) % 1, at = bot + (top - 14 - bot) * wave, glow = (a, b) => ease(1 - Math.abs((a + b) / 2 - at) / (h * .16));
  const part = (Y, hh, fill, s, size = 15.5) => { const g = glow(Y, Y + hh); plate(c, L, Y, bw, hh, 9, fill); if (g > 0) { c.globalAlpha = g; plate(c, L, Y, bw, hh, 9, null, "#ffffff"); c.globalAlpha = 1; } if (s) text(c, s, cx, Y + hh / 2 + .5, size, dark, 600, "center"); };
  arrow(emb, plus + 11); arrow(plus - 11, a0 + ah); arrow(a0, n1 + nh); arrow(n1, f0 + fh); arrow(f0, n2 + nh); arrow(n2, y - 2);
  for (const [from, to] of [[base - 9 * u, n1 + nh / 2], [n1 - gap * .45, n2 + nh / 2]]) { const X = L - w * .075; c.beginPath(); c.moveTo(cx, from); c.lineTo(X + 8, from); c.quadraticCurveTo(X, from, X, from - 8); c.lineTo(X, to + 8); c.quadraticCurveTo(X, to, X + 8, to); c.lineTo(L - 6, to); c.strokeStyle = "#c9d8df"; c.lineWidth = 1.6; c.stroke(); c.beginPath(); c.moveTo(L - 7, to - 4); c.lineTo(L, to); c.lineTo(L - 7, to + 4); c.fillStyle = "#c9d8df"; c.fill(); }
  for (let i = 0; i < 5; i++) { const q = (t * .42 + i * .035) % 1, Y = bot + (y - 6 - bot) * q; c.globalAlpha = Math.sin(q * Math.PI); c.beginPath(); c.arc(cx + (i - 2) * 9, Y, 3.4, 0, 7); c.fillStyle = CHANNELS[i].color; c.fill(); c.strokeStyle = dark; c.lineWidth = 1; c.stroke(); } c.globalAlpha = 1;
  part(emb, eh, "#f3b7a4", "Token embedding"); c.beginPath(); c.arc(cx, plus, 10, 0, 7); c.fillStyle = "#fff"; c.fill(); text(c, "+", cx, plus + .5, 17, dark, 600, "center"); text(c, "Position", cx + 40, plus, 14, INK, 500); stroke(c, "#f6c453", 1.8, cx + 13, cx + 35, q => plus + Math.sin(q / 3.2 + t * 2) * 5, 1);
  part(a0, ah, "#ffc98a", null); text(c, "Multi-head", L + bw * .04, a0 + ah / 2 - 9, Math.min(15.5, bw * .068), dark, 600); text(c, "self-attention", L + bw * .04, a0 + ah / 2 + 10, Math.min(15.5, bw * .068), dark, 600); const n = 6, S = Math.min(ah - 26 * u, bw * .36), cell = S / n, mx = L + bw - S - 13, my = a0 + (ah - S) / 2 + 3; for (let q = 2; q > 0; q--) plate(c, mx + q * 4, my - q * 4, S, S, 4, q === 2 ? "#a9622a" : "#c67c3c"); plate(c, mx, my, S, S, 4, "#fff3e2");
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = (.5 + .5 * Math.sin(t * .8 + i * 1.7 + j * 2.6 + i * j)) ** 3 * .85 + (i === j ? .3 : 0); c.fillStyle = "#b23c17"; c.globalAlpha = clamp(v, .04, 1); c.fillRect(mx + j * cell + 1, my + i * cell + 1, cell - 2, cell - 2); } c.globalAlpha = 1;
  part(n1, nh, "#f4e08a", "Add & norm", 14.5); part(f0, fh, "#9fd4ea", "Feed-forward"); part(n2, nh, "#f4e08a", "Add & norm", 14.5); text(c, "N ×", x + 6, top - 9, 15, INK, 600);
}
const head = (c, s, x, y) => text(c, s, x, y, 15.5, INK, 600);
function lines(c, s, x, y, w, size, lh, color, most = 9) { c.font = `500 ${size}px ${FONT}`; let l = "", n = 0; for (const p of s.split(" ")) { if (c.measureText(l + p).width > w && l) { text(c, l.trim(), x, y + n++ * lh, size, color); l = ""; if (n >= most) return n; } l += p + " "; } text(c, l.trim(), x, y + n * lh, size, color); return n + 1; }
/* example sentences, typed letter by letter */
const SAYS = ["Heart rate was calm this morning. It went up during a 20 minute walk.", "Sat for most of the afternoon and moved less than on other days.", "Spent lunch near four people. Felt good in the answer after it.", "Alone since six o'clock. Skin response is low and steady."];
function report(c, x, y, w, h, t) { plate(c, x, y, w, h, 13, CARD, LINE); head(c, "In words", x + 14, y + 20); text(c, "example", x + w - 14, y + 20, 13.5, DIM, 500, "right"); const T = 6.5, k = Math.floor(t / T), s = SAYS[k % SAYS.length], n = Math.floor(clamp((t % T) / 3) * s.length), cut = s.slice(0, n) + ((t * 2) % 1 < .55 && n < s.length ? "|" : ""); lines(c, cut || " ", x + 14, y + 46, w - 26, 15.5, 21, "#fff", Math.max(2, Math.floor((h - 36) / 21))); }
function states(c, x, y, w, h, t) {
  plate(c, x, y, w, h, 13, CARD, LINE); head(c, "Health and behaviour", x + 14, y + 20); const s = ["Sitting", "Walking", "Sleeping"], v = s.map((_, i) => Math.exp(1.5 * Math.sin(t * .5 + i * 2.1))), sum = v.reduce((p, q) => p + q);
  s.forEach((n, i) => { const Y = y + 45 + i * (h - 54) / 2.75, L = w - 150, p = v[i] / sum; text(c, n, x + 14, Y, 14.5, DIM); plate(c, x + 84, Y - 5, L, 10, 5, "#12232c"); plate(c, x + 84, Y - 5, Math.max(10, L * p), 10, 5, ["#57c4ec", "#a6dd7a", "#93a5ff"][i]); text(c, `${Math.round(p * 100)}%`, x + w - 14, Y, 14.5, INK, 600, "right"); });
}
const NET = [[.5, .5], [.26, .24], [.2, .74], [.44, .1], [.76, .2], [.88, .56], [.68, .88], [.4, .92]], TIES = [[0, 1], [0, 2], [1, 3], [0, 4], [4, 5], [0, 5], [5, 6], [2, 7], [1, 2], [3, 4], [6, 7]];
function network(c, x, y, w, h, t) {
  plate(c, x, y, w, h, 13, CARD, LINE); head(c, w < 280 ? "Social network" : "Social network from Bluetooth", x + 14, y + 20); const P = i => [x + w * (.12 + .76 * NET[i][0]) + Math.sin(t * .6 + i * 2) * 3, y + 42 + (h - 60) * NET[i][1] + Math.cos(t * .5 + i) * 2.5];
  TIES.forEach(([a, b], k) => { const s = ease(Math.sin(t * .45 + k * 1.3), -.5, .9), A = P(a), B = P(b); if (s < .02) return; c.beginPath(); c.moveTo(...A); c.lineTo(...B); c.strokeStyle = "#93a5ff"; c.globalAlpha = .2 + .8 * s; c.lineWidth = 1 + 4 * s; c.stroke(); c.globalAlpha = 1; });
  NET.forEach((_, i) => { const [X, Y] = P(i); c.beginPath(); c.arc(X, Y, i ? 7 : 9.5, 0, 7); c.fillStyle = i ? "#dfe6ff" : HOT; c.fill(); c.strokeStyle = CARD; c.lineWidth = 2; c.stroke(); });
}
function flow(c, x1, y1, x2, y2, t, color, down) {
  const m = down ? [x1, (y1 + y2) / 2, x2, (y1 + y2) / 2] : [(x1 + x2) / 2, y1, (x1 + x2) / 2, y2]; c.beginPath(); c.moveTo(x1, y1); c.bezierCurveTo(...m, x2, y2); c.strokeStyle = color; c.globalAlpha = .45; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;
  for (const k of [0, .5]) { const u = (t * .6 + k) % 1, i = 1 - u, X = i ** 3 * x1 + 3 * i * i * u * m[0] + 3 * i * u * u * m[2] + u ** 3 * x2, Y = i ** 3 * y1 + 3 * i * i * u * m[1] + 3 * i * u * u * m[3] + u ** 3 * y2; c.beginPath(); c.arc(X, Y, 3, 0, 7); c.fillStyle = color; c.fill(); }
}
/* from the top of the Transformer to one of the results */
function branch(c, x1, y1, xb, x2, y2, t, color) {
  const pts = [[x1, y1], [xb, y1], [xb, y2], [x2, y2]], len = pts.slice(1).map((p, i) => Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1])), sum = len.reduce((a, b) => a + b); c.beginPath(); c.moveTo(x1, y1); c.arcTo(xb, y1, xb, y2, 9); c.arcTo(xb, y2, x2, y2, 9); c.lineTo(x2, y2); c.strokeStyle = color; c.globalAlpha = .6; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;
  for (const k of [0, .5]) { let d = ((t * .35 + k) % 1) * sum, i = 0; while (i < 2 && d > len[i]) d -= len[i++]; const w = Math.min(1, d / len[i]), a = pts[i], b = pts[i + 1]; c.beginPath(); c.arc(mix(a[0], b[0], w), mix(a[1], b[1], w), 3, 0, 7); c.fillStyle = color; c.fill(); }
}
export function drawModel(c, w, h, t) {
  c.fillStyle = "#12232c"; c.fillRect(0, 0, w, h); const chip = (r, x, y) => { c.save(); c.translate(x, y); icons[r](c, CHANNELS[r].color); c.restore(); }, face = d => dial(d, "10:09", 72, 3, t, .62);
  if (w >= 900) {
    const M = 26, top = 58, H = h - top - 24, ws = Math.min(.95, w / 1360), ww = 156 * ws, sx = M + ww + 44, sw = w * .19, tx = sx + sw + 26, tw = w * .115, ex = tx + tw + 34, ew = w * .225, ox = ex + ew + 40, ow = w - ox - M, title = (s, x, a = "left") => text(c, s, x, 32, 17, INK, 600, a), yr = r => top + H * (.1 + r * .2), wy = top + H / 2 - 90 * ws;
    title("Smartwatch", M + ww / 2, "center"); title("Sensors", sx); title("Tokens", tx + tw / 2, "center"); title("Transformer", ex + ew * .53, "center"); title("What it learns to tell", ox);
    CHANNELS.forEach((ch, r) => { const y = yr(r), lh = Math.min(38, H * .2 - 40); flow(c, M + ww - 6, wy + 90 * ws + (r - 2) * 22 * ws, sx - 6, y + 4, t + r * .3, ch.color); chip(r, sx + 9, y - lh / 2 - 6); text(c, ch.name, sx + 26, y - lh / 2 - 5, 16, INK, 600); text(c, ch.note, sx + sw, y - lh / 2 - 5, 14, DIM, 500, "right"); trace(c, r, sx, y + 14, sw, lh, t); tokens(c, r, tx, tx + tw, y + 14, lh, t); });
    device(c, M, wy, ws, face); const eb = top + H - 4, cx = ex + ew * .53; CHANNELS.forEach((ch, r) => { const y = yr(r) + 14; flow(c, tx + tw + 2, y, ex + ew * .53 - ew * .36, eb - 18 + (r - 2) * 5, t + r * .2, ch.color); }); transformer(c, ex, top + 8, ew, H - 12, t);
    const g = 12, a = (H - 2 * g) * .32, b = (H - 2 * g) * .31, d = H - 2 * g - a - b; [[a / 2, HOT], [a + g + b / 2, "#a6dd7a"], [a + b + 2 * g + d / 2, "#93a5ff"]].forEach(([y, k], i) => branch(c, cx, top + 7, ox - 20 + i * 5, ox - 2, top + y, t + i * .2, k)); report(c, ox, top, ow, a, t); states(c, ox, top + a + g, ow, b, t); network(c, ox, top + a + b + 2 * g, ow, d, t);
  } else {
    const M = 14, W = w - 2 * M, k = w / 360, ws = Math.min(.62, .56 * k), ww = 156 * ws, sx = M + ww + 22, sw = w - sx - M, title = (s, x, y, a = "left") => text(c, s, x, y, 15.5, INK, 600, a); title("Smartwatch", M, 22); title("Sensors", sx, 22);
    CHANNELS.forEach((ch, r) => { const y = 46 + r * 44; flow(c, M + ww - 4, 145 + (r - 2) * 10, sx - 4, y + 8, t + r * .3, ch.color); text(c, ch.name, sx, y - 4, 14, ch.color, 600); text(c, ch.note, w - M, y - 4, 13, DIM, 500, "right"); trace(c, r, sx, y + 17, sw, 24, t); }); device(c, M, 145 - 90 * ws, ws, face, .8);
    const ty = 304, tw = (W - 4 * 6) / 5; title("Tokens", w / 2, 280, "center"); CHANNELS.forEach((_, r) => tokens(c, r, M + r * (tw + 6), M + r * (tw + 6) + tw, ty + 6, 30, t)); const e0 = 366, eh = 262, cx = M + W * .53; title("Transformer", w - M, 352, "right"); const xb = M + 8, yb = ty + 34, ye = e0 + eh - 11, xe = M + 24 + (W - 24) * .17; CHANNELS.forEach((ch, r) => { const x = M + r * (tw + 6) + tw / 2; c.beginPath(); c.moveTo(x, ty + 22); c.arcTo(x, yb, xb, yb, 8); c.arcTo(xb, yb, xb, ye, 8); c.arcTo(xb, ye, xe, ye, 8); c.lineTo(xe, ye); c.strokeStyle = r ? ch.color : "#c9d8df"; c.globalAlpha = r ? .35 : .5; c.lineWidth = 1.8; c.stroke(); c.globalAlpha = 1; const L = [12, x - xb, ye - yb, xe - xb], q = [[x, ty + 22], [x, yb], [xb, yb], [xb, ye], [xe, ye]]; let d = ((t * .3 + r * .2) % 1) * L.reduce((a, b) => a + b), i = 0; while (i < 3 && d > L[i]) d -= L[i++]; const u = Math.min(1, d / L[i]); c.beginPath(); c.arc(mix(q[i][0], q[i + 1][0], u), mix(q[i][1], q[i + 1][1], u), 3.2, 0, 7); c.fillStyle = ch.color; c.fill(); }); transformer(c, M + 24, e0, W - 24, eh, t);
    const oy = e0 + eh + 34, H = h - oy - M, a = Math.min(112, H * .45); title("What it learns to tell", M, oy - 12); report(c, M, oy + 4, W, a, t); network(c, M, oy + a + 14, W, H - a - 14, t);
  }
}

/* ---- the school day ---- */
function face(c, x, y, r, v) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = v > .5 ? "#ffcf5c" : "#ff9a78"; c.fill(); c.fillStyle = "#1c2831"; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * .34, y - r * .2, r * .11, 0, 7); c.fill(); } const k = (v - .48) * r * 1.3; c.beginPath(); c.moveTo(x - r * .42, y + r * .34 - k * .3); c.quadraticCurveTo(x, y + r * .34 + k, x + r * .42, y + r * .34 - k * .3); c.strokeStyle = "#1c2831"; c.lineWidth = Math.max(1.4, r * .13); c.lineCap = "round"; c.stroke(); }
function wrap(c, s, x, y, w, size, lh) { c.font = `600 ${size}px ${FONT}`; let l = "", n = 0; for (const p of s.split(" ")) { if (c.measureText(l + p).width > w && l) { text(c, l.trim(), x, y + n++ * lh, size, "#fff", 600, "center"); l = ""; } l += p + " "; } text(c, l.trim(), x, y + n * lh, size, "#fff", 600, "center"); return n + 1; }
/* one question on the watch: first the answer, then the mood */
function question(c, ask, u) {
  const [, q, opts, pick, mood] = ask, two = ease(u, 2.5, 2.9), tap = (x, y, a) => { if (a > 0) { c.beginPath(); c.arc(x, y, 14, 0, 7); c.fillStyle = `rgba(255,255,255,${.4 * a})`; c.fill(); } }; c.save(); c.translate(-140 * two, 0);
  const n = wrap(c, q, 63, 24, 116, 16.5, 19), y0 = 24 + n * 19 - 4, h = (154 - y0) / 3; opts.forEach((o, i) => { const on = i === pick ? ease(u, 1.3, 1.6) : 0; plate(c, 5, y0 + i * h, 116, h - 5, 10, on > .5 ? "#e2552b" : "#25343e"); text(c, o, 63, y0 + i * h + (h - 5) / 2 + .5, 15.5, "#fff", 600, "center"); }); tap(63, y0 + pick * h + h / 2, ease(u, .9, 1.3) - ease(u, 1.6, 1.9)); c.restore();
  if (two > 0) { c.save(); c.translate(140 * (1 - two), 0); const v = mix(.5, mood, ease(u, 3.2, 4.1)); text(c, "Mood", 63, 26, 17, "#fff", 600, "center"); face(c, 63, 74, 27, v); plate(c, 14, 122, 98, 7, 3.5, "#33444f"); plate(c, 14, 122, 98 * v, 7, 3.5, "#ffcf5c"); c.beginPath(); c.arc(14 + 98 * v, 125.5, 9, 0, 7); c.fillStyle = "#fff"; c.fill(); tap(14 + 98 * v, 125.5, ease(u, 3, 3.2) - ease(u, 4.2, 4.5)); c.restore(); }
}
export function drawDay(c, w, h, t, story) {
  const small = w < 700, h24 = DAY.hour(t), mm = Math.floor(h24 * 4) % 4 * 15, clock = `${String(Math.floor(h24)).padStart(2, "0")}:${String(mm).padStart(2, "0")}`, now = story[Math.min(160, Math.round(t / DAY.len * 160))];
  const ask = DAY.asks.find(a => t > a[0] && t < a[0] + 5.4), u = ask ? t - ask[0] : 0, open = ask ? ease(u, 0, .35) - ease(u, 5, 5.4) : 0, room = h - (small ? 96 : 24), k = Math.min(small ? 1.05 : 1.45, (room - 40) / 250) * (1 + .06 * open), x = small ? 14 : 34, buzz = ask && u < .7 ? Math.sin(u * 70) * 2.5 * (1 - u / .7) : 0;
  device(c, x + buzz, Math.max(26, (room - 180 * k) / 2 - 4), k, d => { if (open < 1) dial(d, clock, Math.round(66 + now[0] * 30 + 3 * Math.sin(t * .7)), now[1], t, now[0]); if (open > 0) { d.save(); d.translate(0, 170 * (1 - open)); d.fillStyle = "#0b1318"; d.fillRect(-4, -4, 140, 176); question(d, ask, u); d.restore(); } }, .9);
  /* the day so far: movement, people near, answers */
  const M = small ? 10 : 16, H = 78, PW = small ? w - 2 * M : Math.min(640, w * .52), px = w - PW - M, y = h - H - M, x0 = px + (small ? 84 : 92), x1 = px + PW - 16, X = q => x0 + (x1 - x0) * q / DAY.len; plate(c, px, y, PW, H, 12, "rgba(18,35,44,.82)"); ["Movement", "Bluetooth", "Answers"].forEach((n, i) => text(c, n, px + 12, y + 14 + i * 17, 13, INK, 500));
  const n = small ? 54 : 90, bw = (x1 - x0) / n; for (let i = 0; i < n; i++) { const q = story[Math.round((i + .5) / n * 160)]; c.globalAlpha = (i + .5) / n * DAY.len <= t ? 1 : .2; const a = 1.5 + 11 * q[0] * (.75 + .25 * hash(i)), b = 1.5 + Math.min(4, q[1]) * 2.6; plate(c, x0 + i * bw, y + 20 - a, bw - 1.4, a, 1, "#57c4ec"); c.fillStyle = "#93a5ff"; c.fillRect(x0 + i * bw, y + 37 - b, bw - 1.4, b); } c.globalAlpha = 1;
  DAY.asks.forEach(a => { if (t > a[0] + 2.8) face(c, X(a[0]), y + 48, 7, a[4]); else { c.beginPath(); c.arc(X(a[0]), y + 48, 4.5, 0, 7); c.strokeStyle = "#7d97a3"; c.lineWidth = 1.5; c.stroke(); } }); for (const k of [8, 12, 16, 20]) text(c, `${k}:00`, X((k - 8) / 14 * DAY.len), y + H - 11, 12.5, DIM, 500, k === 8 ? "left" : "center"); c.fillStyle = "#fff"; c.fillRect(X(t) - 1, y + 7, 2, 50);
}
