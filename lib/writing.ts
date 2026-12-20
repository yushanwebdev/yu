import { html, type PageContext } from "#yuweb";
import { fragment, guestPost, pathFor, type Story } from "./content.ts";
import { forward, icon } from "./layout.ts";

async function cover(story: Story) {
  const art = story.cover === "font"
    ? html`<span class="glyph"><b>Aa</b></span>`
    : html`<span class="city">${await fragment("art/city.svg")}</span>`;
  return html`<span class="cover" aria-hidden="true">${art}</span>`;
}

export async function row(ctx: PageContext, story: Story) {
  return html`<article data-item="${story.cover}" data-type="writing">
    <a class="piece" href="${ctx.href(pathFor(story))}">
      ${await cover(story)}
      <span class="title">${story.title}${forward}</span>
      <span class="kind">${story.kind}</span>
    </a>
  </article>`;
}

export async function readNext(ctx: PageContext, story: Story) {
  return html`<a class="next-story" href="${ctx.href(pathFor(story))}">
    <span class="micro">Read next</span><strong>${story.title}</strong>${forward}${await cover(story)}
  </a>`;
}

export async function expo(ctx: PageContext) {
  const post = await guestPost();
  const label = html`<span class="cover" aria-hidden="true"><span class="knot">
    ${["signal", "bronze"].map(name => html`<img class="${name}" src="${ctx.href("/assets/" + name + ".webp")}" alt="" loading="lazy">`)}
  </span></span><span class="kind">${post.category}</span><span class="title">${post.title}${icon("arrow")}</span>`;
  return html`<article data-item="expo" data-type="writing">
    <a class="piece fallback" href="${post.url}">${label}</a>
    <ui-dialog>
      <ui-dialog-trigger><button class="piece" aria-label="Open ${post.title}" type="button">${label}</button></ui-dialog-trigger>
      <ui-dialog-backdrop hidden></ui-dialog-backdrop>
      <ui-dialog-content hidden>
        <div class="modal-head"><span class="kind">${post.category}</span>
        <ui-dialog-close><button type="button" aria-label="Close details">${icon("close")}</button></ui-dialog-close></div>
        <ui-dialog-title>${post.title}</ui-dialog-title>
        <ui-dialog-description>${post.summary}</ui-dialog-description>
        <p>${post.body}</p><p>${post.extra}</p>
        <a href="${post.url}" target="_blank" rel="noopener">${post.link} ${icon("arrow")}</a>
      </ui-dialog-content>
    </ui-dialog>
  </article>`;
}
