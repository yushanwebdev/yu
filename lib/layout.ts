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
      <a href="#writing">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4.7-1.1L20 7.6a2.86 2.86 0 0 0-4-4L4.9 15ZM13.5 20H21"/></svg>Writing
      </a>
      <a href="#about">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="7.5" r="4"/><path d="M4.5 20c0-3.7 3.3-6 7.5-6s7.5 2.3 7.5 6"/></svg>About
      </a>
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
  <div class="tools" hidden>
    <ui-toggle>
      <button type="button" class="appearance" aria-label="Dark mode">
        <span class="orbit" aria-hidden="true">
          <svg viewBox="0 0 24 24" class="day">
            <circle cx="12" cy="12" r="4.25"/>
            <path d="M12 2v2.3M12 19.7V22M2 12h2.3M19.7 12H22M4.93 4.93l1.62 1.62m10.9 10.9 1.62 1.62M4.93 19.07l1.62-1.62m10.9-10.9 1.62-1.62"/>
          </svg>
          <svg viewBox="0 0 24 24" class="night">
            <path d="M20.8 14.36A9.06 9.06 0 0 1 9.64 3.2 9 9 0 1 0 20.8 14.36Z"/>
            <path stroke="none" fill="currentColor" d="M17 2.3C17.65 5.6 18.2 6.15 21.5 6.8 18.2 7.45 17.65 8 17 11.3 16.35 8 15.8 7.45 12.5 6.8 15.8 6.15 16.35 5.6 17 2.3Z"/>
          </svg>
        </span>
      </button>
    </ui-toggle>
  </div>
  ${reading ? html`<span class="progress" aria-hidden="true"></span>` : null}
</header>
${intro ? html`${intro}<div class="reading">${body}${footer}</div>` : html`${body}${footer}`}
</body></html>`;
}
