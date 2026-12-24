/* Research interests: four cards with moving logos choose what the frame below shows. */
{
  const cards = [...document.querySelectorAll(".topic")], stage = document.getElementById("stage"), worlds = document.querySelector(".worlds"), tabs = [...worlds.querySelectorAll("button")], says = [...document.querySelectorAll(".say")];
  let topic = "agents", world = "street", engine = null;
  async function scene() { if (engine) (await engine).show(topic === "agents" ? world : topic); }
  function choose(k) { topic = k; cards.forEach(b => b.setAttribute("aria-pressed", b.dataset.topic === k)); says.forEach(s => { s.hidden = s.dataset.topic !== k; }); worlds.hidden = k !== "agents"; scene(); }
  cards.forEach(b => b.addEventListener("click", () => choose(b.dataset.topic)));
  tabs.forEach(b => b.addEventListener("click", () => { world = b.dataset.world; tabs.forEach(x => x.setAttribute("aria-pressed", x === b)); scene(); }));
  /* the 3D part is loaded only when the reader gets close to it */
  const near = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; near.disconnect(); engine = import(new URL("js/stage.js", document.baseURI).href); engine.catch(() => { document.getElementById("wait").textContent = "The scenes need a web server. They work on the published page."; }); scene(); }, { rootMargin: "700px" }); near.observe(stage);
}
