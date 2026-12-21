import { execFileSync } from "node:child_process";

execFileSync(process.execPath, ["vendor/yuweb/src/cli.ts", "build", ...process.argv.slice(2)], {
  env: { ...process.env, YU_MINIFY: "1" },
  stdio: "inherit",
});
