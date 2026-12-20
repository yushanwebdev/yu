import { html, page } from "#yuweb";
import { titleDial } from "../lib/career.ts";
import { fragment, stories } from "../lib/content.ts";
import { layout } from "../lib/layout.ts";
import { expo, row } from "../lib/writing.ts";

export default page({
  modules: ["theme", "home", "wave", "margins"],
  async render(ctx) {
    return layout(ctx, "Yushan Fernando · Web & mobile engineer",
      "Programmer, thinker and builder in Sri Lanka. Notes on web and mobile engineering, design and life.",
      html`${await fragment("art/syntax.html")}
        <main class="bound">
          <section id="writing" class="block split">
            <h2 tabindex="-1">Writing</h2>
            <div class="essays">
              ${await expo(ctx)}
              ${await Promise.all(stories.map(story => row(ctx, story)))}
            </div>
          </section>
          ${titleDial(ctx)}
        </main>`, await fragment("content/intro.html"));
  }
});
