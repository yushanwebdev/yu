import { html, page } from "#yuweb";
import { assetName } from "../shared/lib/assets.ts";
import { titleDial } from "../features/career/index.ts";
import { certifications } from "../features/certifications/index.ts";
import { hero } from "../features/hero/index.ts";
import { fragment } from "../content/collection.ts";
import { layout } from "../layouts/base.ts";
import { writing } from "../features/writing/index.ts";

export default page({
  modules: ["theme", assetName("home"), "wave", "margins"],
  async render(ctx) {
    return layout(
      ctx,
      "Yushan Fernando · AI, Web and Mobile Engineer",
      "Programmer, thinker and builder in Sri Lanka. Notes on web and mobile engineering, design and life.",
      html`${await fragment("art/syntax.html")}
        <main class="bound">
          ${await writing(ctx)}
          ${certifications(ctx)}
          ${titleDial(ctx)}
        </main>`,
      await hero(),
    );
  },
});
