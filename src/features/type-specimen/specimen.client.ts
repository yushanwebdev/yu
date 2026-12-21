import { required } from "../../shared/lib/dom.client.js";
import { dialKey, percent } from "./internal/dial.client.js";

function yuDial(initial: number, onChange: (value: number) => void) {
  let ticks = "";
  for (let k = 0; k <= 50; k++) {
    const angle = k * 4.8 - 120;
    ticks +=
      '<path d="M100 3v' +
      (k % 5 ? 5 : 10) +
      '" transform="rotate(' +
      angle +
      ' 100 100)" stroke-width="' +
      (k % 5 ? 0.58 : 1.3) +
      '"/>';
  }
  const content =
    '<div class="knob"><div tabindex="0" class="dial" role="slider" aria-label="Monospace amount" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 200 200" stroke="currentColor">' +
    ticks +
    '</svg><span class="rim"><span class="face"><span class="pointer"></span></span></span></div><output></output></div>';
  const template = document.createElement("template");
  template.innerHTML = content;
  const knob = required(".knob", template.content);
  const dial = required(".dial", knob);
  const output = required("output", knob);
  let value = initial;
  let dragging = false;

  function set(next: number) {
    value = percent(next);
    dial.setAttribute("aria-valuenow", String(value));
    dial.setAttribute("aria-valuetext", value + "%");
    dial.style.setProperty("--axis", String(value / 100));
    output.value = value + "%";
    onChange(value);
  }

  dial.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary || dragging) {
      return;
    }
    const start = value;
    const origin = event.clientY;
    dial.focus({ preventScroll: true });
    dragging = true;
    dial.classList.add("drag");
    YuControls.bindDrag(dial, event, {
      cancelOnEscape: true,
      onMove: ({ y }) => set(start + (origin - y) / 1.5),
      onEnd: (_, cancelled) => {
        dragging = false;
        dial.classList.remove("drag");
        if (cancelled) {
          set(start);
        }
      },
    });
  };
  dial.onkeydown = (event) => {
    const next = dialKey(value, event.key);
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    set(next);
  };
  set(initial);
  return { knob, set };
}

export function initType(root: HTMLElement) {
  const specimen = required<HTMLInputElement>(".spec-text", root);
  const controls = [...root.querySelectorAll(".specimen details label")].map((label) => ({
    input: required("input", label),
    output: required("output", label),
  }));
  const initial = 25;
  let mono = initial;
  function showType() {
    const axes = controls.map(({ input, output }) => {
      output.value = input.value;
      return `"${input.dataset.tag}" ${input.value}`;
    });
    axes.push(`"MONO" ${mono / 100}`);
    specimen.style.fontVariationSettings = axes.join(",");
  }

  const dial = yuDial(initial, (value) => {
    mono = value;
    showType();
  });
  required(".yu-adjust", root).replaceChildren(dial.knob);
  controls.forEach(({ input }) => input.addEventListener("input", showType));
  required(".reset", root).addEventListener("click", () => {
    specimen.value = specimen.defaultValue;
    controls.forEach(({ input }) => {
      input.value = input.defaultValue;
    });
    dial.set(initial);
  });
}
