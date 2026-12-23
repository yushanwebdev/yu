import { html } from "#yuweb";
import type { PageContext } from "#yuweb";
import { icon } from "../../shared/ui/icons.ts";
import { courses, providers } from "./courses.ts";

export function certifications(ctx: PageContext) {
  const assets = "/assets/certifications/";
  const firstYear = courses.at(-1)?.date.slice(4, 8);
  const lastYear = courses[0].date.slice(4, 8);
  return html`<section id="certifications" aria-label="Certifications">
    <div class="cert-index">
      <div class="cert-heading">
        <h2>Certifications<span class="stop" aria-hidden="true">.</span></h2>
        <span>${firstYear} – ${lastYear}</span>
      </div>
      ${courses.map(({ title, provider, date, id }) => {
        const { name, logo } = providers[provider];
        return html`<a class="cert-row" data-certificate="${id}" href="${ctx.href(assets + id + ".webp")}">
          <span class="cert-mark" data-provider="${provider}">
            <img src="${ctx.href(assets + "providers/" + logo)}" width="62" height="62" alt="" loading="lazy" decoding="async">
          </span>
          <span class="cert-name">${title}</span>
          <span class="cert-info"><span class="cert-issuer">${name}</span> <span class="cert-date">${date}</span></span>
        </a>`;
      })}
    </div>
    <div class="cert-view" hidden>
      <div class="cert-tools">
        <div aria-live="polite" aria-atomic="true"><h2 class="cert-name"></h2><p class="cert-issuer"></p></div>
        <button type="button" class="cert-zoom" aria-label="Zoom certificate" aria-pressed="false">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15L21 21M7 10H13"/><path class="plus" d="M10 7V13"/></svg>
        </button>
        <button type="button" class="cert-close" aria-label="Close certificate">${icon("close")}</button>
      </div>
      <div class="cert-stage">
        <button type="button" class="cert-paper" aria-pressed="false" aria-label="Magnify certificate" disabled>
          <img alt="" draggable="false">
        </button>
        <a class="cert-original" hidden>Open certificate image</a>
      </div>
    </div>
    <div class="cert-pager" hidden>
      <button type="button" aria-label="Previous certifications">${icon("down")}</button>
      <div class="cert-count" role="status" aria-atomic="true">
        <strong></strong><span class="sr"> of </span><span class="cert-track" aria-hidden="true"></span>${courses.length}
      </div>
      <button type="button" aria-label="Next certifications">${icon("down")}</button>
    </div>
  </section>`;
}
