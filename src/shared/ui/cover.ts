import { html } from "#yuweb";
import type { PageContext } from "#yuweb";
export function cover(ctx: PageContext, story: { cover: string }) {
  const art =
    story.cover === "font"
      ? html`<span class="glyph"><b>Aa</b></span>`
      : html`<span class="city"><img src="${ctx.href("/assets/city.svg")}" width="900" height="490" loading="lazy" alt=""></span>`;
  return html`<span class="cover" aria-hidden="true">${art}</span>`;
}
