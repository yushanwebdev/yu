import { html } from "#yuweb";
import type { PageContext } from "#yuweb";
import { fragment } from "../../content/collection.ts";

export async function navigation(ctx: PageContext, back?: { href: string; label: string }) {
  const mark = await fragment("art/symbol.svg");
  const chevron = html`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M15.25 4.25 7.5 12l7.75 7.75"/></svg>`;
  return html`<header class="yu-nav">
  <div class="yu-carrier">
    <span class="yu-cap" aria-hidden="true"></span>
    ${
      back
        ? html`<a class="yu-back" href="${ctx.href(back.href)}" aria-label="${back.label}">${chevron}</a>`
        : html`<span class="yu-back" aria-hidden="true">${chevron}</span>`
    }
    <ui-toggle inert>
      <button type="button" class="yu-orb" aria-label="Dark mode">
        <span class="yu-mark" aria-hidden="true">${mark}</span>
      </button>
    </ui-toggle>
  </div>
</header>`;
}
