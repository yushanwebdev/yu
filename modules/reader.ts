import { required } from "./dom.js";

const root = required(".reader");
const progress = required(".progress");
document.documentElement.classList.add("reading-ready");

function measure() {
  const distance = document.documentElement.scrollHeight - innerHeight;
  const fraction = distance > 0 ? scrollY / distance : 1;
  progress.style.transform = `scaleX(${Math.max(0, Math.min(1, fraction))})`;
}
addEventListener("scroll", measure, { passive: true });
new ResizeObserver(measure).observe(root);
measure();

for (const dialog of root.querySelectorAll<HTMLElement>("ui-dialog")) {
  const original = required<HTMLImageElement>(".shot img", dialog);
  const big = required<HTMLImageElement>(".zoom img", dialog);
  dialog.addEventListener("openchange", (event) => {
    if (event.detail.value) {
      big.src = original.src;
      big.alt = original.alt;
    }
  });
}

if (root.querySelector(".spec-text") && typeof YuControls !== "undefined") {
  const { initType } = await import("./specimen.js");
  initType(root);
  document.documentElement.classList.add("type-ready");
}
