// Each page opts in independently. Pausing the wave freezes the margin artwork.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduced.matches;
reduced.addEventListener("change", () => {
  paused = reduced.matches;
  positionFragments();
});
document.addEventListener("visibilitychange", positionFragments);
document.querySelector<HTMLElement>(".transport ui-toggle")?.addEventListener("pressedchange", (e) => {
  paused = e.detail.value;
  positionFragments();
});
// Measure untransformed anchors only when the layout changes. The position
// depends solely on scroll distance, so reversing a scroll retraces the path.
const fragments = Array.from(document.querySelectorAll<HTMLElement>("[data-travel]"), (el) => ({
  el,
  travel: Number(el.dataset.travel),
  anchor: null as number | null,
}));
function positionFragments() {
  if (paused || document.hidden) {
    return;
  }
  const middle = window.scrollY + window.innerHeight / 2;
  for (const f of fragments) {
    if (f.anchor === null) {
      continue;
    }
    // Limit travel near the ends of the page and keep neighbouring lines apart.
    const offset = f.travel * Math.tanh((middle - f.anchor) / 390);
    f.el.style.translate = "0 " + offset.toFixed(2) + "px";
  }
}
function measureFragments() {
  for (const f of fragments) {
    const parent = f.el.offsetParent;
    f.anchor = parent ? parent.getBoundingClientRect().top + window.scrollY + f.el.offsetTop : null;
  }
  positionFragments();
}
const layout = new ResizeObserver(measureFragments);
for (const area of document.querySelectorAll(
  ".field,.intro-copy,.reading,#writing,.career,.font-body,.scene,.cut .talk",
)) {
  layout.observe(area);
}
window.addEventListener("scroll", positionFragments, { passive: true });
window.addEventListener("resize", measureFragments);
