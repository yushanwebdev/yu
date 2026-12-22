import { html } from "#yuweb";
import type { PageContext } from "#yuweb";
import { fragment, articleFragment, nextStory, speakers } from "../content/collection.ts";
import type { Story } from "../content/collection.ts";
import { heading, readNext } from "../features/reader/index.ts";
import { photoViewer } from "../features/photo-viewer/index.ts";
import { layout } from "./base.ts";

async function findingFont(ctx: PageContext, story: Story) {
  return html`${await articleFragment(story, "artwork/letters.html")}
    <div class="font-body">
      ${await articleFragment(story, "artwork/geometry.html")}
      <div class="column">
        ${heading(story)}
        ${await articleFragment(story)}
        ${await readNext(ctx, nextStory(story))}
      </div>
    </div>`;
}

async function colombo(ctx: PageContext, story: Story) {
  const notes = await speakers();
  const talks = await Promise.all(
    notes.map(async (speaker, i) => {
      const src = ctx.href("/assets/" + speaker.photo + ".webp");
      return html`<div class="talk">
      ${await articleFragment(story, "artwork/" + speaker.photo + ".html")}
      ${photoViewer(src, speaker.name, speaker.name + " on stage at TEDx Colombo")}
      <div><span class="micro">Talk ${String(i + 1).padStart(2, "0")}</span><h3>${speaker.name}</h3>
      <p class="role">${speaker.role}</p><p>${speaker.note}</p></div>
    </div>`;
    }),
  );
  return html`<div class="front skyline" role="img" aria-label="Colombo’s Lotus Tower and waterfront silhouetted against an orange sun">
    ${await fragment("static/assets/city.svg")}
  </div>
    <div class="column cut">
      <div class="scene">
        ${await articleFragment(story, "artwork/intro.html")}
        ${heading(story)}
        ${await articleFragment(story)}
      </div>
      <div class="talks"><h2>Seven talks from Colombo</h2>${talks}</div>
      <div class="scene">
        ${await articleFragment(story, "artwork/closing.html")}
        <blockquote class="closing">“The people who are crazy enough to think they can change the world are the ones who do.”<cite>Apple, “Think different”</cite></blockquote>
        ${await readNext(ctx, nextStory(story))}
      </div>
    </div>`;
}

export async function article(ctx: PageContext, story: Story) {
  const body = story.cover === "font" ? await findingFont(ctx, story) : await colombo(ctx, story);
  return layout(
    ctx,
    story.title + " · Yushan Fernando",
    story.description,
    html`<main class="reader" id="article"><article data-slug="${story.slug}" aria-labelledby="headline">${body}</article></main>`,
  );
}
