import { bindCertifications } from "../features/certifications/certifications.client.js";
import { coverFlow } from "../features/writing/cover-flow.client.js";
import { required } from "../shared/lib/dom.client.js";

coverFlow(required("#writing"));
bindCertifications(required("#certifications"));

// Read each colour from the rendered swatch, including colour-mix() results.
const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
const note = required(".guide-note");
const swatches = document.querySelectorAll(".swatch");
function updateColours() {
  if (!pixel) {
    return;
  }
  for (const swatch of swatches) {
    pixel.fillStyle = getComputedStyle(required("span", swatch)).backgroundColor;
    pixel.fillRect(0, 0, 1, 1);
    const rgb = pixel.getImageData(0, 0, 1, 1).data.slice(0, 3);
    required("code", swatch).textContent =
      "#" +
      Array.from(rgb, (n) => n.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
  }
}

if (navigator.clipboard) {
  note.textContent = "Select a colour to copy its CSS variable.";
  for (const swatch of swatches) {
    const variable = "var(--" + required("span", swatch).dataset.colour + ")";
    const button = document.createElement("button");
    button.type = "button";
    button.title = "Copy " + variable;
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(variable);
        note.textContent = "Copied " + variable;
      } catch {
        note.textContent = variable;
      }
    };
    swatch.append(button);
    button.append(...swatch.querySelectorAll("span,strong,code"));
  }
}
updateColours();
new MutationObserver(updateColours).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", updateColours);
