# Signal · Yushan Fernando

Personal site built with [yuweb](https://github.com/yushanwebdev/yuweb). Each page is rendered to HTML at build time. The production output can be served from a static host with directory indexes.

| Path | Content |
| --- | --- |
| `/` | Signal wave, Sri Lanka clock, writing, background and experience |
| `/finding-font/` | Essay about Recursive, geometric illustrations and an editable type specimen |
| `/tedx-colombo-2025/` | Director’s Cut edition with seven talks, photos and cinema illustrations |

The Expo post links to the original publication. With scripting enabled, a dialog shows a short introduction first. Article artwork appears on hover and keyboard focus where space permits. The theme choice lasts for the browser tab. Reduced motion starts the wave paused and disables the initial parallax.

## Run locally

Use Node.js 22.18 or newer. Node 24 is recommended. No package installation or environment file is required.

```sh
npm run dev
```

Open [localhost on port 4173](http://127.0.0.1:4173/). Changes trigger a rebuild. Refresh the browser to see them.

## Build and check

```sh
npm test
npm run build
npm run serve
```

Use HTTP for previews so browser modules and directory links resolve correctly. For a release at the domain root, set the actual origin to generate canonical links and a sitemap.

```sh
SITE_ORIGIN=https://yushanweb.dev npm run build
```

Publish just the contents of `dist/`. No server runtime, API keys or deployment account is part of the build.

The optional browser checks require Python 3, the Python Playwright package and Chromium. After a build run `python3 tests/browser.py`. The script starts its own temporary server and checks both scripted and script-free navigation, responsive layouts, previews, controls and dialogs.

## Editing

- `content/` contains trusted, hand-authored HTML fragments and the validated JSON for the speakers and Expo post. Keep untrusted input out of HTML and SVG fragments.
- `lib/content.ts` defines the article metadata. `routes/[slug].ts` builds the two essays. `routes/index.ts` assembles the homepage.
- `lib/layout.ts` and `lib/writing.ts` share the shell, footer, article links and previews. Use `ctx.href` for internal links.
- `art/` contains the inline artwork. `static/` contains local fonts, CSS, images and UI SDK browser bundles. `modules/` contains optional client enhancements.
- The framework generates the HTML and emits page modules. The YU styles define the visual design. UI SDK supplies dialog, collapsible menu, toggle and drag behaviour.

## Framework and asset sources

`vendor/yuweb/` contains the unmodified `src/` and `package.json` of [@yuweb/framework 0.1.0 at 20e34fc](https://github.com/yushanwebdev/yuweb/tree/20e34fc5859a7982e31efa9cfee887beae4bf02a/packages/framework). The `#yuweb` import points to that snapshot. This lets a fresh checkout build offline, independently of the framework repository. To reproduce the snapshot from a local upstream clone, extract the following archive into an empty directory and compare it with `vendor/yuweb/`.

```sh
git -C /path/to/yuweb archive 20e34fc5859a7982e31efa9cfee887beae4bf02a:packages/framework src package.json > /tmp/yuweb-framework.tar
```

The Signal assets include UI SDK (see `static/vendor/LICENSE.txt`), Chakra Petch and Recursive (see the OFL notices in `static/fonts/`). The portfolio text, photographs and illustrations are site-specific.
