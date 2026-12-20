import { defineSite } from "#yuweb";

export default defineSite({
  lang: "en",
  modulesDir: process.env.YU_MODULES_DIR,
  origin: process.env.SITE_ORIGIN || undefined,
});
