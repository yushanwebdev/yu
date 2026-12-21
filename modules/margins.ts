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
  const half = window.innerHeight / 2;
  const middle = window.scrollY + half;
  for (const f of fragments) {
    if (f.anchor === null || Math.abs(middle - f.anchor) > half + Math.abs(f.travel) + 250) {
      continue;
    }
    // Limit travel near the ends of the page and keep neighbouring lines apart.
    const offset = f.travel * Math.tanh((middle - f.anchor) / 390);
    f.el.style.translate = "0 " + offset.toFixed(2) + "px";
  }
}
function measureFragments() {
  const tops = new Map<Element, number>();
  for (const f of fragments) {
    const parent = f.el.offsetParent;
    if (!parent) {
      f.anchor = null;
      continue;
    }
    const top = tops.get(parent) ?? parent.getBoundingClientRect().top + window.scrollY;
    tops.set(parent, top);
    f.anchor = top + f.el.offsetTop;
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
