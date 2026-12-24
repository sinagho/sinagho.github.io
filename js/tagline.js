/* The line under the name is typed live and follows the background scene.
   Each scene has [start, words that take turns, end]; "\n" starts a new line. */
{
  const LINES = {
    crowd: ["Learning how ", ["people", "robots", "players", "agents"], " move,\nmeet and influence each other."],
    social: ["Learning who ", ["matters to", "walks with", "makes way for"], " whom,\nand how it changes over time."],
    signals: ["Learning everyday life from\n", ["heart rate", "movement", "GPS", "ecological momentary assessment"], "."]
  };
  const p = document.querySelector(".tagline"), full = document.createElement("span"), live = document.createElement("span"), a = document.createElement("span"), caret = document.createElement("i"), b = document.createElement("span");
  full.className = "sr"; full.textContent = p.textContent; live.setAttribute("aria-hidden", "true"); live.append(a, caret, b); p.replaceChildren(full, live); p.classList.add("live");
  let scene = document.querySelector('#backs [aria-pressed="true"]').dataset.back, k = 0, run = 0, seen = true;
  const wait = ms => new Promise(done => setTimeout(done, ms)), put = (l, r) => { a.textContent = l; b.textContent = r; };
  const whole = () => { const [s, w, e] = LINES[scene]; put(s + w[k], e); };
  /* one loop at a time: a new run ends the older one */
  async function type(fresh) {
    const me = ++run, ok = async ms => { await wait(ms); return me === run; }; if (!window.motion.on) return whole();
    if (fresh) {
      let s = a.textContent + b.textContent; const keep = "Learning "; while (s.length > keep.length) { s = s.slice(0, Math.max(keep.length, s.length - 3)); put(s, ""); if (!await ok(14)) return; }
      const [f, w, e] = LINES[scene], goal = f + w[k]; s = keep; while (s.length < goal.length) { s = goal.slice(0, s.length + 1); put(s, ""); if (!await ok(32)) return; }
      for (let i = 0; i <= e.length; i++) { put(goal + e.slice(0, i), ""); if (!await ok(16)) return; } whole();
    }
    for (;;) {
      if (!await ok(2100)) return; if (!seen || document.hidden) continue;
      const [f, w, e] = LINES[scene]; let s = w[k]; while (s.length) { s = s.slice(0, -1); put(f + s, e); if (!await ok(34)) return; }
      k = (k + 1) % w.length; while (s.length < w[k].length) { s = w[k].slice(0, s.length + 1); put(f + s, e); if (!await ok(62)) return; }
    }
  }
  addEventListener("scene", e => { if (e.detail === scene) return; scene = e.detail; k = 0; type(true); });
  addEventListener("motion", () => { whole(); type(false); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(p); whole(); type(false);
}
