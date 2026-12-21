import { defineSite } from "#yuweb";
import { stageAssets } from "./tools/assets.ts";

export default defineSite({
  lang: "en",
  routesDir: "src/routes",
  ...stageAssets(process.env.YU_MINIFY === "1"),
  origin: process.env.SITE_ORIGIN || undefined,
});
