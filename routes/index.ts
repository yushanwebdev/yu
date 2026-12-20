import { html, page } from "#yuweb";
import { titleDial } from "../lib/career.ts";
import { fragment, stories } from "../lib/content.ts";
import { layout } from "../lib/layout.ts";
import { expo, row } from "../lib/writing.ts";

export default page({
  modules: ["theme", "home", "wave", "margins"],
  async render(ctx) {
    return layout(
      ctx,
      "Yushan Fernando · Web & mobile engineer",
      "Programmer, thinker and builder in Sri Lanka. Notes on web and mobile engineering, design and life.",
      html`${await fragment("art/syntax.html")}
        <main class="bound">
          <section id="writing" class="block" aria-label="Writing" tabindex="-1">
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
          </section>
          ${titleDial(ctx)}
        </main>`,
      await fragment("content/intro.html"),
    );
  },
});
