import { readFile } from "node:fs/promises";
import { trusted } from "#yuweb";
import { fragment } from "../../content/collection.ts";

export const hero = () => fragment("src/content/intro.html");

// Inline the glyphs and weight range of the introduction and quote. The rest of
// the site can fetch the complete variable face without reflowing this text.
export async function introFont() {
  const [body, heading] = await Promise.all([
    readFile(new URL("../../../art/RecursiveIntro.woff2", import.meta.url), "base64"),
    readFile(new URL("../../../art/ChakraIntro.woff2", import.meta.url), "base64"),
  ]);
  return trusted(
    `<style>@font-face{font-family:"Recursive Intro";font-weight:400 510;font-display:swap;src:url("data:font/woff2;base64,${body}") format("woff2")}
    @font-face{font-family:"Chakra Intro";font-weight:600;font-display:swap;src:url("data:font/woff2;base64,${heading}") format("woff2")}</style>`,
  );
}
