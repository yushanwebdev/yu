import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    "vendor/**",
    "static/vendor/**",
    "dist/**",
    ".yu-modules-*/**",
    "test-results/**",
  ],
  // The Node and browser projects already run tsc in their own CI job.
  options: { ...cloudflare.options, typeCheck: false },
  overrides: [
    // Narrow event targets using native DOM constructors before accessing element APIs.
    {
      files: ["modules/cover-flow.ts", "modules/floating-yu.ts", "modules/wave.ts"],
      rules: { "@nkzw/no-instanceof": "off" },
    },
    // The test runner owns registration and reports failures itself.
    {
      files: ["**/*.test.ts"],
      rules: {
        "typescript/no-floating-promises": [
          "error",
          {
            allowForKnownSafeCalls: [{ from: "package", package: "node", name: ["test", "describe"] }],
          },
        ],
      },
    },
    { files: ["tests/tools/check-*.ts"], rules: { "no-console": "off" } },
  ],
});
