import { html, page } from "#yuweb";
import { assetName } from "../shared/lib/assets.ts";
import { titleDial } from "../features/career/index.ts";
import { certifications } from "../features/certifications/index.ts";
import { writing } from "../features/writing/index.ts";
import { layout } from "../layouts/base.ts";
import kit from "../shared/design-system/tokens.json" with { type: "json" };

const samples = [
  ["display", "Display", ""],
  ["title", "Title", ""],
  ["body", "Reading", " Sans"],
  ["label", "Label", " Mono"],
] as const;

const swatches = [
  ["Paper", "paper"],
  ["Panel", "panel"],
  ["Muted", "muted"],
  ["Ink", "ink"],
  ["Signal Orange", "accent"],
  ["YU mark", "mark-accent"],
  ["Selection", "selection-text"],
  ["Interaction", "interactive-text"],
];

export default page({
  modules: ["theme", assetName("design")],
  async render(ctx) {
    return layout(
      ctx,
      "YU Design System · Yushan Fernando",
      "The colours, type, spacing and interactive components of Yushan Fernando’s website.",
      html`<main class="bound" id="guide" tabindex="-1">
        <div class="guide-intro">
          <h1>YU Design System<span class="stop">.</span></h1>
          <p>Use the floating YU button to switch between Graphite Light and Dark.</p>
        </div>
        <section aria-labelledby="palette">
          <h2 id="palette">Colour</h2>
          <div class="swatches">
            ${swatches.map(
              ([label, role]) => html`<div class="swatch">
              <span data-colour="${role}"></span>
              <strong>${label}</strong><code>--${role}</code>
            </div>`,
            )}
          </div>
          <p class="guide-note" role="status">Use Signal Orange for marks and the darker text shades on light surfaces.</p>
        </section>
        <section aria-labelledby="type">
          <h2 id="type">Typography</h2>
          ${samples.map(
            ([role, label, suffix]) => html`<div class="type-line" data-type-role="${role}">
            <span>${kit.type[role].family}${suffix}</span>
            <code>${label} · ${kit.type[role].weight}</code>
          </div>`,
          )}
        </section>
        <section aria-labelledby="spacing">
          <h2 id="spacing">Spacing</h2>
          <div class="spacing-scale">
            ${kit.space.map(
              (px) => html`<div>
              <svg aria-hidden="true" width="12" height="${px}"><rect width="12" height="100%" rx="2"/></svg>
              <code>${px}px</code>
            </div>`,
            )}
          </div>
        </section>
        <section aria-labelledby="components">
          <h2 id="components">Components in motion</h2>
          <p>Swipe a cover, open a certificate or select a company. These are the same controls used on the homepage.</p>
          ${await writing(ctx)}
        </section>
        ${certifications(ctx)}
        ${titleDial(ctx)}
      </main>`,
    );
  },
});
