import { html } from "#yuweb";
import type { PageContext } from "#yuweb";
import type { Story } from "../../content/collection.ts";
import { cover } from "../../shared/ui/cover.ts";
import { guestPost, pathFor, stories } from "../../content/collection.ts";
import { forward, icon } from "../../shared/ui/icons.ts";
export async function writing(ctx: PageContext) {
  return html`<section id="writing" class="block" aria-label="Writing" tabindex="-1">
            <div class="cover-scene">
              <div class="covers" role="group" aria-label="Choose an article"></div>
            </div>
            <div class="captions">
              <button type="button" class="previous" aria-label="Previous article">
                <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
              </button>
              <div class="stories" aria-live="polite" aria-atomic="true">
                ${await Promise.all(stories.map((story) => row(ctx, story)))}
                ${await expo(ctx)}
              </div>
              <button type="button" class="next" aria-label="Next article">
                <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
              </button>
            </div>
            <div class="position" aria-hidden="true"></div>
          </section>`;
}

async function row(ctx: PageContext, story: Story) {
  return html`<article data-item="${story.cover}" data-type="writing">
    <a class="piece" href="${ctx.href(pathFor(story))}">
      ${cover(ctx, story)}
      <span class="title">${story.title}${forward}</span>
      <span class="kind">${story.kind}</span>
    </a>
  </article>`;
}

async function expo(ctx: PageContext) {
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
