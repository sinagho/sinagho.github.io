/* Theme button, pause switch for all animations, active menu item, and figure zoom. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
$("#year").textContent = new Date().getFullYear();

/* ---- theme ---- */
$("#theme").addEventListener("click", () => {
  const now = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  root.dataset.theme = now === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
});

/* ---- pause switch; animations start paused for people who asked for less motion ---- */
const calm = matchMedia("(prefers-reduced-motion: reduce)");
window.motion = { on: !calm.matches };
function setMotion(on) {
  window.motion.on = on;
  $$(".pause").forEach(b => { b.innerHTML = `<svg viewBox="0 0 16 16"><path d="${on ? "M4 3h3v10H4zM9 3h3v10H9z" : "M4.500 2.500v11L13.500 8z"}"/></svg>`; b.setAttribute("aria-label", on ? "Pause animations" : "Play animations"); });
  dispatchEvent(new Event("motion"));
}
$$(".pause").forEach(b => b.addEventListener("click", () => setMotion(!window.motion.on)));
calm.addEventListener("change", () => setMotion(!calm.matches));
setMotion(window.motion.on);

/* ---- active menu item ---- */
const menu = $$(".bar nav a"), sections = $$("main .sec");
function markMenu() {
  const atEnd = innerHeight + scrollY >= root.scrollHeight - 4;
  const now = atEnd ? sections.at(-1) : sections.filter(s => s.getBoundingClientRect().top < innerHeight * .3).at(-1);
  menu.forEach(a => a.classList.toggle("on", !!now && a.hash === "#" + now.id));
}
addEventListener("scroll", markMenu, { passive: true });
markMenu();

/* ---- figure zoom ---- */
const zoom = $("#zoom");
$$(".fig").forEach(b => {
  b.setAttribute("aria-label", "Enlarge figure: " + $("img", b).alt);
  b.addEventListener("click", () => {
    const from = $("img", b), to = $("img", zoom);
    to.src = from.src; to.alt = from.alt; zoom.showModal();
  });
});
zoom.addEventListener("click", e => { if (e.target.tagName !== "IMG") zoom.close(); });
