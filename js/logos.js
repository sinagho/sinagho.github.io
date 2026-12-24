/* The small 3D logos are short films (img/logo-*). They run only while they are on the screen,
   and they follow the pause switch of the page. */
{
  const films = [...document.querySelectorAll("video.logo")], near = new Set();
  const sync = () => films.forEach(v => { if (window.motion.on && near.has(v) && !document.hidden) v.play().catch(() => {}); else v.pause(); });
  const eye = new IntersectionObserver(list => { list.forEach(e => (e.isIntersecting ? near.add(e.target) : near.delete(e.target))); sync(); }, { rootMargin: "80px" });
  films.forEach(v => { v.muted = true; eye.observe(v); }); addEventListener("motion", sync); document.addEventListener("visibilitychange", sync);
}
