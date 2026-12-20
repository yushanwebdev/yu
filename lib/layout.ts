import { attrs, html, type Html, type PageContext } from "#yuweb";
import { fragment } from "./content.ts";

export const icon = (name: "arrow" | "down" | "close") =>
  html`<svg aria-hidden="true" class="ico"><use href="#${name}"/></svg>`;
export const forward = html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>`;

function navigation(ctx: PageContext, reading: boolean) {
  if (reading) return html`<a class="return" href="${ctx.href("/#writing")}">
    <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Writing</a>`;
  return html`<ui-collapsible id="navigation">
    <ui-collapsible-trigger><button id="menu" type="button">Menu ${icon("down")}</button></ui-collapsible-trigger>
    <ui-collapsible-panel as-child keep-mounted><nav id="sections" aria-label="Main">
      <a href="#writing">Writing</a><a href="#about">About</a>
    </nav></ui-collapsible-panel>
  </ui-collapsible>`;
}

export async function layout(ctx: PageContext, title: string, description: string, body: Html, intro?: Html) {
  const reading = ctx.route !== "/";
  const [icons, mark, signature] = await Promise.all(
    ["art/icons.svg", "art/symbol.svg", "art/signature.svg"].map(fragment)
  );
  const sheets = ["signal", "finish", "collection", "adjustments", "site", "city", "style", "reader",
    ...(ctx.route === "/tedx-colombo-2025/" ? ["cinema"] : []), "enhance"];
  const footer = html`<footer class="bound">
  <a class="byline" href="#top" aria-label="Yushan Fernando, back to top">${signature}</a>
  <div><a href="https://github.com/yushanwebdev" target="_blank" rel="noopener">GitHub ${icon("arrow")}</a>
  <a href="https://www.linkedin.com/in/yushan-fernando/" target="_blank" rel="noopener">LinkedIn ${icon("arrow")}</a></div>
  <a href="#top" class="back">Back to top <svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21V3m-7 7 7-7 7 7"/></svg></a>
</footer>`;
  return html`<!doctype html>
<html lang="${ctx.site.lang}" class="signal">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="light dark">
<script>
  // Apply a saved choice before the stylesheets paint.
  try {
    const saved = localStorage.getItem("yu.finish");
    if (saved === "graphite-light" || saved === "graphite-dark") {
      document.documentElement.dataset.theme = saved;
    }
  } catch {}
</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="author" content="Yushan Fernando">
${ctx.canonical ? html`<link rel="canonical" href="${ctx.canonical}">` : null}
<link rel="icon" href="${ctx.href("/favicon.svg")}" type="image/svg+xml">
<link rel="stylesheet" href="${ctx.href("/fonts/fonts.css")}">
${sheets.map(name => html`<link rel="stylesheet" href="${ctx.href("/css/" + name + ".css")}">`)}
<script defer src="${ctx.href("/vendor/sdk.min.js")}"></script>
${ctx.route === "/finding-font/" ? html`<script defer src="${ctx.href("/vendor/controls.min.js")}"></script>` : null}
${ctx.assets}
</head>
<body id="top"${attrs({"data-reading": reading})}>
<a class="skip" href="${reading ? "#article" : "#writing"}">${reading ? "Skip to article" : "Skip to writing"}</a>
${icons}
<header>
  <a class="brand" href="${reading ? ctx.href("/") : "#top"}" aria-label="Yushan Fernando, home">${mark}</a>
  ${navigation(ctx, reading)}
  <div class="tools">
    <label class="finish" hidden>
      <span aria-hidden="true"><i></i></span>
      <select id="finish" aria-label="Colour theme" autocomplete="off">
        <option value="graphite-light">Graphite Light</option>
        <option value="graphite-dark">Graphite Dark</option>
      </select>${icon("down")}
    </label>
  </div>
  ${reading ? html`<span class="progress" aria-hidden="true"></span>` : null}
</header>
${intro ? html`${intro}<div class="reading">${body}${footer}</div>` : html`${body}${footer}`}
</body></html>`;
}
