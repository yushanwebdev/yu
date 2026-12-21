import { readFile } from "node:fs/promises";
import { attrs, html, trusted } from "#yuweb";
import type { Html, PageContext } from "#yuweb";
import { fragment } from "./content.ts";

export const icon = (name: "arrow" | "down" | "close") =>
  html`<svg aria-hidden="true" class="ico"><use href="#${name}"/></svg>`;
export const forward = html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>`;

// Inline the glyphs and weight range of the introduction and quote. The rest of
// the site can fetch the complete variable face without reflowing this text.
async function introFont() {
  const [body, heading] = await Promise.all([
    readFile(new URL("../art/RecursiveIntro.woff2", import.meta.url), "base64"),
    readFile(new URL("../art/ChakraIntro.woff2", import.meta.url), "base64"),
  ]);
  return trusted(
    `<style>@font-face{font-family:"Recursive Intro";font-weight:400 510;font-display:swap;src:url("data:font/woff2;base64,${body}") format("woff2")}
    @font-face{font-family:"Chakra Intro";font-weight:600;font-display:swap;src:url("data:font/woff2;base64,${heading}") format("woff2")}</style>`,
  );
}

export async function layout(ctx: PageContext, title: string, description: string, body: Html, intro?: Html) {
  const reading = ctx.route !== "/";
  const chevron = html`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M15.25 4.25 7.5 12l7.75 7.75"/></svg>`;
  const [icons, mark] = await Promise.all(["art/icons.svg", "art/symbol.svg"].map(fragment));
  const theatre = ctx.route === "/tedx-colombo-2025/";
  const sheets = [
    "site",
    ...(ctx.route === "/finding-font/" ? ["adjustments"] : []),
    "style",
    "floating-yu",
    reading ? "reader" : "home",
    ...(theatre ? ["cinema"] : []),
  ];
  const footer = html`<footer class="bound">
  <a class="byline" href="#top" aria-label="Yushan Fernando, back to top"><svg viewBox="0 0 686.32 96" aria-hidden="true"><use href="${ctx.href("/assets/signature.svg")}#signature"/></svg></a>
  <div><a href="https://www.linkedin.com/in/yushan-fernando/" target="_blank" rel="noopener">LinkedIn ${icon("arrow")}</a>
  <a href="https://github.com/yushanwebdev" target="_blank" rel="noopener">GitHub ${icon("arrow")}</a></div>
  <a href="#top" class="back">Back to top <svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21V3m-7 7 7-7 7 7"/></svg></a>
</footer>`;
  return html`<!doctype html>
<html lang="${ctx.site.lang}" class="signal">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="light dark">
<meta name="viewport" content="width=device-width,initial-scale=1">
${reading ? html`<link rel="expect" href="#headline" blocking="render">` : null}
<style>@media(prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}</style>
<script data-home="${ctx.href("/")}">
  // Apply a saved choice before the stylesheets paint.
  try {
    const saved = localStorage.getItem("yu.finish");
    if (saved === "graphite-light" || saved === "graphite-dark") {
      document.documentElement.dataset.theme = saved;
    }
  } catch {}

  // Register before first paint. PageReveal may run before deferred modules.
  (() => {
    const home = new URL(document.currentScript.dataset.home, location.href);
    const root = document.documentElement;
    const isHome = location.pathname === home.pathname;
    const previous = () => window.navigation?.activation?.from?.url || document.referrer;

    const navigating = performance.getEntriesByType("navigation")[0]?.type === "navigate";
    const source = navigating ? document.referrer : previous();
    const from = source ? new URL(source) : null;
    if (from?.origin === home.origin && from.pathname !== location.pathname) {
      // Articles wait for #headline after the complete inline cover. Only
      // returning readers need to wait for Writing on the home page.
      if (isHome && (location.hash === "#writing" || window.navigation?.activation?.navigationType === "traverse")) {
        const target = document.createElement("link");
        target.rel = "expect";
        target.href = "#writing";
        target.setAttribute("blocking", "render");
        document.head.append(target);
        root.dataset.returnStory = from.pathname;
      }

      // Preserve the capsule animation for browsers without page transitions.
      if (navigating) {
        if (from.pathname === home.pathname) root.dataset.yuArrival = "expand";
        else if (isHome && location.hash === "#writing") root.dataset.yuArrival = "collapse";
      }
    }

    // Types belong to one navigation, including when a cached page is restored.
    function classify(transition, other, activation) {
      if (!transition?.types || !other) return;
      const url = new URL(other);
      if (url.origin !== home.origin || url.pathname === location.pathname) return;
      if (isHome || url.pathname === home.pathname) {
        transition.types.add("story");
      } else {
        const back = activation?.navigationType === "traverse" &&
          activation.from && activation.entry.index < activation.from.index;
        transition.types.add(back ? "previous-article" : "next-article");
      }
    }
    addEventListener("pageswap", e => classify(e.viewTransition, e.activation?.entry.url, e.activation));
    addEventListener("pagereveal", e => {
      if (!e.viewTransition) return;
      classify(e.viewTransition, previous(), window.navigation?.activation);
      if (!isHome || !root.dataset.returnStory) return;
      // The native snapshot can precede the carousel module on a cold return.
      const writing = document.getElementById("writing");
      if (!writing) return;
      if (!writing.classList.contains("flow")) {
        const link = Array.from(writing.querySelectorAll("a.piece")).find(a => a.pathname === root.dataset.returnStory);
        if (link) {
          link.classList.add("return-cover");
          e.viewTransition.finished.then(() => link.classList.remove("return-cover"));
        }
      }
      if (location.hash === "#writing") writing.scrollIntoView({behavior:"instant"});
    });
  })();
</script>
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="author" content="Yushan Fernando">
${ctx.canonical ? html`<link rel="canonical" href="${ctx.canonical}">` : null}
<link rel="icon" href="${ctx.href("/favicon.svg")}" type="image/svg+xml">
${reading ? null : await introFont()}
${sheets.map((name) => html`<link rel="stylesheet" href="${ctx.href("/css/" + name + ".css")}">`)}
<script defer src="${ctx.href(theatre ? "/vendor/dialog-sdk.min.js" : "/vendor/sdk.min.js")}"></script>
${ctx.route === "/finding-font/" ? html`<script defer src="${ctx.href("/vendor/controls.min.js")}"></script>` : null}
${ctx.assets}
</head>
<body id="top"${attrs({ "data-reading": reading })}>
<a class="skip" href="${reading ? "#article" : "#writing"}">${reading ? "Skip to article" : "Skip to writing"}</a>
${icons}
<header class="yu-nav">
  <div class="yu-carrier">
    <span class="yu-cap" aria-hidden="true"></span>
    ${
      reading
        ? html`<a class="yu-back" href="${ctx.href("/#writing")}" aria-label="Back to Writing">${chevron}</a>`
        : html`<span class="yu-back" aria-hidden="true">${chevron}</span>`
    }
    <ui-toggle inert>
      <button type="button" class="yu-orb" aria-label="Dark mode">
        <span class="yu-mark" aria-hidden="true">${mark}</span>
      </button>
    </ui-toggle>
  </div>
</header>
${reading ? html`<span class="progress" aria-hidden="true"></span>` : null}
${intro ? html`${intro}<div class="reading">${body}${footer}</div>` : html`${body}${footer}`}
</body></html>`;
}
