import { required } from "../../shared/lib/dom.client.js";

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
