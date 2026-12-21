import { dynamicPage, html } from "#yuweb";
import type { PageContext } from "#yuweb";
import { fragment, speakers, stories } from "../lib/content.ts";
import type { Story } from "../lib/content.ts";
import { icon, layout } from "../lib/layout.ts";
import { readNext } from "../lib/writing.ts";

function heading(story: Story) {
  return html`<div class="eyeline"><span>${story.kind}</span>
    ${story.cover === "colombo" ? html`<time datetime="2025-06-01">1 June 2025</time>` : null}
    <span>2 min read</span></div>
    <h1 id="headline" tabindex="-1">${story.title}<span class="stop">.</span></h1>
    <div class="credit">Yushan Fernando</div>`;
}

async function findingFont(ctx: PageContext, story: Story) {
  return html`${await fragment("art/letters.html")}
    <div class="font-body">
      ${await fragment("art/geometry.html")}
      <div class="column">
        ${heading(story)}
        ${await fragment("content/finding-font.html")}
        ${await readNext(ctx, stories[1])}
      </div>
    </div>`;
}

async function colombo(ctx: PageContext, story: Story) {
  const notes = await speakers();
  const talks = await Promise.all(
    notes.map(async (speaker, i) => {
      const src = ctx.href("/assets/" + speaker.photo + ".webp");
      const photo = html`<img src="${src}" width="1400" height="933" alt="${speaker.name} on stage at TEDx Colombo" loading="lazy">`;
      return html`<div class="talk">
      ${await fragment("art/cinema/" + speaker.photo + ".html")}
      <a class="shot fallback" href="${src}">${photo}</a>
      <ui-dialog>
        <ui-dialog-trigger><button type="button" class="shot" aria-label="Enlarge photo of ${speaker.name}">
          ${photo}
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6m-6 0 6-6M4 14v6h6m0-6-6 6"/></svg>
        </button></ui-dialog-trigger>
        <ui-dialog-backdrop hidden></ui-dialog-backdrop>
        <ui-dialog-content class="zoom" hidden>
          <img alt=""><div class="photo-caption"><ui-dialog-title>${speaker.name}</ui-dialog-title>
          <ui-dialog-close><button aria-label="Close photograph">${icon("close")}</button></ui-dialog-close></div>
        </ui-dialog-content>
      </ui-dialog>
      <div><span class="micro">Talk ${String(i + 1).padStart(2, "0")}</span><h3>${speaker.name}</h3>
      <p class="role">${speaker.role}</p><p>${speaker.note}</p></div>
    </div>`;
    }),
  );
  return html`<div class="front theatre"><picture><source media="(width <= 600px)" type="image/avif" srcset="${ctx.href("/assets/stage-mobile.avif")}"><source type="image/avif" srcset="${ctx.href("/assets/stage.avif")}"><img width="1400" height="933" fetchpriority="high" src="${ctx.href("/assets/stage.webp")}" alt="The red TEDxColombo stage before the speakers arrived"></picture></div>
    <div class="column cut">
      <div class="scene">
        ${await fragment("art/cinema/intro.html")}
        ${heading(story)}
        ${await fragment("content/tedx-colombo-2025.html")}
      </div>
      <div class="talks"><h2>Seven talks from Colombo</h2>${talks}</div>
      <div class="scene">
        ${await fragment("art/cinema/closing.html")}
        <blockquote class="closing">“The people who are crazy enough to think they can change the world are the ones who do.”<cite>Apple, “Think different”</cite></blockquote>
        ${await readNext(ctx, stories[0])}
      </div>
    </div>`;
}

export default dynamicPage<Story>({
  modules: ["theme", "reader", "margins"],
  entries: () => stories.map((story) => ({ params: { slug: story.slug }, data: story })),
  async render(ctx, story) {
    const body = story.cover === "font" ? await findingFont(ctx, story) : await colombo(ctx, story);
    return layout(
      ctx,
      story.title + " · Yushan Fernando",
      story.description,
      html`<main class="reader" id="article"><article data-slug="${story.slug}" aria-labelledby="headline">${body}</article></main>`,
    );
  },
});
