import { html } from "#yuweb";
import type { PageContext } from "#yuweb";
import { guestPost, pathFor } from "./content.ts";
import type { Story } from "./content.ts";
import { forward, icon } from "./layout.ts";

function cover(ctx: PageContext, story: Story) {
  const art =
    story.cover === "font"
      ? html`<span class="glyph"><b>Aa</b></span>`
      : html`<span class="city"><img src="${ctx.href("/assets/city.svg")}" width="900" height="490" loading="lazy" alt=""></span>`;
  return html`<span class="cover" aria-hidden="true">${art}</span>`;
}

export async function row(ctx: PageContext, story: Story) {
  return html`<article data-item="${story.cover}" data-type="writing">
    <a class="piece" href="${ctx.href(pathFor(story))}">
      ${cover(ctx, story)}
      <span class="title">${story.title}${forward}</span>
      <span class="kind">${story.kind}</span>
    </a>
  </article>`;
}

export async function readNext(ctx: PageContext, story: Story) {
  return html`<a class="next-story" href="${ctx.href(pathFor(story))}">
    <span class="micro">Read next</span><strong>${story.title}</strong>${forward}${cover(ctx, story)}
  </a>`;
}

export async function expo(ctx: PageContext) {
  const post = await guestPost();
  return html`<article data-item="expo" data-type="writing">
    <a class="piece" href="${post.url}" target="_blank" rel="noopener">
      <span class="cover" aria-hidden="true"><span class="collab">
        <img src="${ctx.href("/assets/yu-expo.webp")}" alt="" width="900" height="600" loading="lazy">
      </span></span>
      <span class="title">${post.title}${icon("arrow")}</span>
      <span class="kind">${post.category}</span>
    </a>
  </article>`;
}
