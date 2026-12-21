import { html } from "#yuweb";
import type { PageContext } from "#yuweb";
import type { Story } from "../../content/collection.ts";
import { cover } from "../../shared/ui/cover.ts";
import { pathFor } from "../../content/collection.ts";
import { forward } from "../../shared/ui/icons.ts";
export function heading(story: Story) {
  return html`<div class="eyeline"><span>${story.kind}</span>
    ${story.cover === "colombo" ? html`<time datetime="2025-06-01">1 June 2025</time>` : null}
    <span>2 min read</span></div>
    <h1 id="headline" tabindex="-1">${story.title}<span class="stop">.</span></h1>
    <div class="credit">Yushan Fernando</div>`;
}

export async function readNext(ctx: PageContext, story: Story) {
  return html`<a class="next-story" href="${ctx.href(pathFor(story))}">
    <span class="micro">Read next</span><strong>${story.title}</strong>${forward}${cover(ctx, story)}
  </a>`;
}
