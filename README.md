# YU · Yushan Fernando

Personal site built with [yuweb](https://github.com/yushanwebdev/yuweb). Each page is rendered to HTML at build time. The production output can be served from a static host with directory indexes.

| Path | Content |
| --- | --- |
| `/` | Animated wave, Sri Lanka clock, writing, certifications and the career title dial |
| `/finding-font/` | Essay about Recursive, geometric illustrations and an editable type specimen |
| `/tedx-colombo-2025/` | Director’s Cut edition with seven talks, photos and cinema illustrations |
| `/design/` | [YU design system](src/routes/design.ts) with live swatches, typography, spacing and interactive components |

The Expo post opens directly in a new tab. The other essays open in the current tab. Writing opens with Finding Font. Swipe the covers, use the chevrons or arrow keys, or select a side cover to bring it forward. The centered cover and title open the article. Without JavaScript all three articles remain visible as links. Graphite Light and Graphite Dark follow the device appearance by default, even without JavaScript. Tap YU to switch themes. The 60px circle expands into a 110px capsule on detail pages. The chevron returns to Writing from articles and to the homepage from the design system. It works without JavaScript. The design system is indexable and included in the sitemap. YU remains a separate UI SDK toggle. Both controls request a short pulse on supported devices. Reduced motion skips the capsule animation and circular theme reveal. A manual selection overrides the device setting across pages, tabs and visits while local storage is available. Reduced motion also disables initial parallax and starts the wave paused.

### Native page transitions

On supported browsers the active cover expands into its article over 420 ms. The capsule link returns to the matching cover. Read next uses a short slide and fade, with the direction reversed on history back. The YU control stays anchored and its theme reveal remains independent. These are normal links with no client-side router. Reduced motion disables the page animations and the external Expo link still opens in a new tab.

## Run locally

Use Node.js 22.18 or later on the 22.x line, or Node.js 24 or newer. Node 24 is recommended. Install the locked development tools before building. No environment file is required.

```sh
npm ci
npm run dev
```

Open [localhost on port 4173](http://127.0.0.1:4173/). Changes trigger a rebuild. Refresh the browser to see them.

## Build and check

```sh
npm run check
npm run serve
```

`npm run build` runs strict TypeScript checks before generating the site. The Node and browser configurations use separate globals. Run `npm run typecheck` for a quick check while editing. The development server still rebuilds on save without waiting for the type checker.

### Oxc tooling

Run `npm run format` to format first-party JavaScript and TypeScript with Oxfmt. `npm run format:check` verifies the same files without writing. The [formatter configuration](.oxfmtrc.json) leaves embedded HTML and vendored assets alone.

`npm run lint` runs [Cloudflare’s type-aware Oxlint preset](https://github.com/cloudflare/oxlint-config) on first-party source, tests and tooling. The [configuration](oxlint.config.ts) excludes generated output and vendored code. It allows native DOM type guards in event handlers, Node test registration and console output in the Git check scripts. TypeScript compilation checks run separately.

`npm run test:architecture` uses the Oxc parser and resolver to check import boundaries and actual source paths. Browser imports ending in `.js` must resolve to their `.ts` source. The framework alias must resolve to the public yuweb entry point.

`npm run build` uses [Oxc transform and minify](tools/assets.ts) on browser modules targeting ES2022. Each build stages its own files before yuweb builds the dependency graph and writes the final assets. This keeps lazy imports, preloads and manifest hashes consistent. `npm run dev` uses the same asset paths with readable, unminified modules. The Oxc packages are development dependencies.

`npm run check` checks formatting, lints and builds the site and runs the Node tests. These check links, canonical URLs, module loading, keyboard and drag behavior, Git conventions and byte-for-byte agreement between two fresh builds. When a generated test fails, fast-check reports the failing input, seed and replay path.

Use HTTP for previews so browser modules and directory links resolve correctly. For a release at the domain root, set the actual origin to generate canonical links and a sitemap.

```sh
SITE_ORIGIN=https://yushanweb.dev npm run build
```

Publish just the contents of `dist/`. No server runtime, API keys or deployment account is part of the build.

For the browser checks, install Python 3, Playwright and Pillow (`python3 -m pip install -r tests/requirements.txt`) and Chromium (`python3 -m playwright install chromium`). After a build run `python3 tests/browser.py`. The script starts its own temporary server and checks both scripted and script-free navigation, responsive layouts, previews, controls and dialogs.

## Quality checks

- `npm run check` verifies the [feature boundaries](#editing) and keeps browser and build-time imports separate. It checks static imports, re-exports and literal dynamic imports.
- The [size budgets](tests/checks/budgets.test.ts) estimate transfer size with gzip for text and raw bytes for binary assets. Limits in KiB are 28 per HTML page, 160 for all scripts, 24 for styles, 1120 for fonts, 1400 for images and 2800 for the entire build. Review the measured sizes before raising a limit.
- Run `python3 tests/quality.py` after building. axe-core checks 16 page, viewport and theme combinations against WCAG A/AA rules through 2.2. Automated checks still need manual keyboard and screen reader review.
- Sixteen [visual references](tests/visual) cover all four pages in both Graphite themes at desktop and mobile widths, including the circle on the homepage and the expanded capsule on the design page and both articles. The clock is fixed, motion is reduced and thumbnails are compared after fonts and images load. A size change or more than 0.5% of pixels changing by over 32 in any RGB channel fails. See `test-results/visual/` or the CI artifact. For intentional design changes run `python3 tests/quality.py --update`, inspect the images and commit only the expected differences.

### Pull request checks

[CI](.github/workflows/ci.yml) runs when a PR opens, receives commits, reopens or is edited, and on pushes to `main`. The required `verify` job reads all thirteen validation results. A failure, cancellation or skipped job blocks a successful result. The browser, accessibility, visual and performance jobs download the same build from that run.

| Job | What to run locally |
| --- | --- |
| `branch` | `npm run test:branch` |
| `commits` | `npm run test:commits` after fetching main. CI also checks the PR title. |
| `typecheck` | `npm run typecheck` |
| `format` | `npm run format:check` |
| `lint` | `npm run lint` |
| `build` | `npm run build` includes the local type check. CI runs that step separately. |
| `tests` | `npm run test:unit` covers the site build, dial and Git conventions. |
| `architecture` | `npm run test:architecture` |
| `browser` | `python3 tests/browser.py` |
| `accessibility` | `python3 tests/quality.py --check accessibility` |
| `visual-regression` | `python3 tests/quality.py --check visual` |
| `performance` | `npm run test:budgets` and the Lighthouse commands below |
| `security` | Run the dependency and secret scans below. |

**Performance.** Build first. Use Node 24, Python 3.12 and Chrome or Chromium. Set `CHROME_PATH` if Chrome is outside the usual locations. Lighthouse has its own lockfile so it stays out of ordinary installs.

```sh
npm ci --prefix tests/performance --ignore-scripts
python3 -m unittest discover -s tests/performance
python3 tests/performance/lighthouse.py
```

Lighthouse measures each of the four pages five times per profile, with normal motion. A disposable Chrome session opens only `about:blank` before the server starts to separate browser setup from site loading. Each of the 40 measured visits gets a fresh Chrome profile. Page order rotates each round and mobile and desktop visits alternate.

**Total Blocking Time budget.** Each page must stay at or below a median of 50 ms separately on mobile and desktop. Every overrun emits a warning. Missing visits, an over-budget median or a failed transfer budget block merging and deployment. The score target is 100 in all four categories. Individual scores below 100 still emit warnings.

**PR comments.** On same-repository PRs, `lighthouse-comment` updates one GitHub Actions comment with median scores, all differing scores and every TBT sample in run order. Incomplete groups appear as “Unavailable”. The reporting job has no checkout. The workflow summary records every visit and CPU benchmark. The performance log compares elapsed and CPU time for long renderer tasks when the trace includes both. Download `lighthouse-reports` within seven days for the HTML, JSON, DevTools logs and traces. Fork and Dependabot PRs use the read-only summary.

**Security.** Use a Python virtual environment for pip-audit and install Gitleaks 8.30.1. CI verifies the Gitleaks archive checksum and checks out full history. Use a full clone for equivalent coverage.

```sh
npm audit --audit-level=high
npm audit --prefix tests/performance --audit-level=high
python3 -m pip install pip-audit==2.10.1
pip-audit --strict -r tests/requirements.txt
gitleaks git --redact --no-banner .
```

High or critical npm advisories, known vulnerabilities in the resolved Python test dependencies, detected secrets and scanner errors fail the job. Dependency audits cover the manifests listed here. Review changes to vendored code separately.

CI temporarily exempts [CVE-2026-137940](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) only while the browser tests pin `Pillow==13.0.0` and only before **2027-01-05 00:00 UTC**. The tests compare screenshots and never call the affected `ImageMath` operations. Pillow is absent from the deployed site. The local audit above reports the advisory even during this window. Pin a patched release when available and remove the exception from `.github/workflows/ci.yml` and this note.

## Cloudflare Pages releases

The [CI workflow](.github/workflows/ci.yml) builds with `SITE_ORIGIN=https://yushanweb.dev` and uploads the tested `site` artifact to the existing `personal-space` Pages project. The deployment job uses a fresh runner without a checkout. It compares the published HTML and sitemap with the artifact before announcing a URL.

- Opening, reopening or updating a same-repository PR into `main` starts CI. After `verify` and the Lighthouse comment succeed, Pages uses the Git head branch as the preview source. For example, `feat/contact-form` gets a stable `feat-contact-form.personal-space-and.pages.dev` URL. One PR comment names the branch and links to the Cloudflare-provided alias and exact deployment. Failed runs leave the last successful preview in place. Fork and Dependabot PRs run validation without deployment credentials.
- After a merge, the `main` push goes through CI again. Production deploys to [yushanweb.dev](https://yushanweb.dev) only for the current head of `main` associated with a merged PR. Pages records `main` as the production branch and includes the merged branch and PR number in its deployment message. Each PR and production have separate deployment queues. A stale run cannot republish an older commit after a newer deployment.
- Store a Cloudflare token scoped to this account with **Cloudflare Pages → Edit** as the [Actions secret](https://github.com/yushanwebdev/yu/settings/secrets/actions) `CLOUDFLARE_API_TOKEN`. The account ID identifies the Pages account. Keep the token out of source and logs. If the token changes, rerun the failed deployment while the build artifact is available (one day), or rerun all jobs to rebuild it.
- For a production rollback, open the `personal-space` project in Cloudflare Pages, select the previous successful production deployment and choose **Rollback to this deployment**. Revert the corresponding change through a PR before the next release.

## Deployment monitoring

After deploying the site, set the GitHub Actions repository variable `SITE_ORIGIN` to its public canonical HTTPS origin without a path. The [production smoke test](.github/workflows/monitor.yml) runs from main every six hours or on manual dispatch and skips when unset. A fresh Chromium session checks each page, its expected heading and an interactive control. Failed resources, HTTP errors and uncaught script errors fail the run. The Actions log includes synthetic response and rendering times. These checks load public pages without adding tracking to visitors' browsers.

For a local dry run use `npm run serve` and then `SITE_ORIGIN=http://127.0.0.1:4173 python3 tests/monitor.py` in another terminal.

## Contributing

The [yuweb conventions](https://github.com/yushanwebdev/yuweb/tree/20e34fc5859a7982e31efa9cfee887beae4bf02a/tests/tools) apply here. Run `npm ci` in a checkout to enable the commit-message and pre-push checks in `.githooks`.

- Name branches like `feat/verify-site` or `fix/clock-position`. Use a type and a lowercase, hyphenated description within 60 characters. See [branch names](tests/tools/branch-names.ts) for generated branch exceptions.
- Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) for commits and PR titles. Keep the first line within 100 characters, for example `fix(clock): keep the second hand inside the dial`. Squash local fixups before pushing.
- Run `npm run test:branch` and `npm run test:commits` after fetching `origin/main`. The latter checks the commits unique to your branch.

The [workflow](.github/workflows/ci.yml) checks commits and the PR title, branch naming and the site (including Chromium with JavaScript enabled and disabled). Server-side merge requirements are configured separately. To enable the matching policy on a new repo, import [main.json](.github/rulesets/main.json) under **Settings → Rules → Rulesets → New ruleset → Import a ruleset** after checking that the jobs appear on a PR. For an existing ruleset, edit its required status checks in place. The proposed policy requires `commits`, `branch` and `verify`, allows squash merges through PRs, and blocks force pushes and deletion on main. Admin bypass is limited to PRs.

## Editing

Routes and layouts compose independent features. Keep UI behaviour with the feature that owns it. Use the YU design system for appearance, UI SDK for interactions and yuweb for static HTML, links and asset delivery.

| Location | Responsibility |
| --- | --- |
| `src/routes/` | Homepage, design reference and article entry points, route parameters and page modules |
| `src/layouts/` | Shared document shell, article compositions and browser startup |
| `src/features/` | `hero` (wave and clock), `writing` (Cover Flow), `career` (title dial), `certifications` (provider index and certificate viewer), `navigation` (YU capsule), `reader` (progress and next story), `type-specimen` and `photo-viewer` (TEDx photos) |
| `src/content/articles/<slug>/` | Article HTML, validated metadata, artwork and article-specific data |
| `src/shared/` | Design tokens, base styles, shared animation, UI primitives and DOM helpers |
| `art/` and `static/` | Inline brand assets and publicly served images, fonts and SDK files |

### Adding or changing a feature

- Export build-time markup from `index.ts`. Expose browser behaviour through top-level `*.client.ts` files. Keep private browser helpers in `internal/`. Colocate styles and `*.test.ts` tests with the feature.
- Features may import their own implementation, shared code and content. Compose multiple features in a route or layout. Shared code stays independent of features and content. The [architecture tests](tests/checks/architecture.test.ts) check these rules.
- Use relative `.client.js` imports in browser modules and `.ts` imports in build code. Give browser modules unique basenames. [Asset staging](tools/assets.ts) links them into yuweb’s flat module directory and combines CSS in explicit cascade order. Register new styles in the relevant sheet there.
- Add courses newest first in `src/features/certifications/courses.ts`. Store each public certificate as `static/assets/certifications/<id>.webp` and its provider logo in the adjacent `providers/` directory. The index links directly to each image, so it also works without scripts.
- Edit homepage copy in `src/content/intro.html` and job history in `src/features/career/employers.ts`. Use `ctx.href` for internal links. Keep untrusted input out of HTML and SVG fragments.
- The [collection](src/content/collection.ts) discovers local articles by `index.html`, validates `metadata.json` and sorts by `order`. Expo has metadata only and links offsite. A new article design needs a matching template in `src/layouts/article.ts`, a cover and a schema update.

## Framework and asset sources

`vendor/yuweb/` contains the unmodified `src/` and `package.json` of [@yuweb/framework 0.1.0 at 20e34fc](https://github.com/yushanwebdev/yuweb/tree/20e34fc5859a7982e31efa9cfee887beae4bf02a/packages/framework). The `#yuweb` import points to that snapshot. The framework stays local. After installing the development dependencies, the site builds offline. To reproduce the snapshot from a local upstream clone, extract the following archive into an empty directory and compare it with `vendor/yuweb/`.

```sh
git -C /path/to/yuweb archive 20e34fc5859a7982e31efa9cfee887beae4bf02a:packages/framework src package.json > /tmp/yuweb-framework.tar
```

The title dial uses local copies of the [Blott](https://www.blott.com/), [Intervest](https://intervest.lk/images/logo_intervest.svg) and [eBEYONDS](https://www.ebeyonds.com/images/logo.png) wordmarks.

The website assets include UI SDK (see `static/vendor/LICENSE.txt`), Chakra Petch and Recursive (see the OFL notices in `static/fonts/`). The portfolio text, photographs and illustrations are site-specific.


### Rebuilding the UI SDK bundles

Use a temporary directory with `npm install --ignore-scripts @ui-sdk/web@0.1.0-beta.25 @ui-sdk/core@0.1.0-beta.25 esbuild@0.25.12`. From that directory, run the commands below and copy the three outputs to `static/vendor/`, retaining the license. Use one registration bundle per page so the toggle and dialog share the same runtime.

```sh
echo 'import "@ui-sdk/web/toggle"' | npx esbuild --bundle --minify --global-name=YuSDK --outfile=sdk.min.js
echo 'import "@ui-sdk/web/toggle"; import "@ui-sdk/web/dialog"' | npx esbuild --bundle --minify --global-name=YuSDK --outfile=dialog-sdk.min.js
echo 'export { bindDrag } from "@ui-sdk/core"' | npx esbuild --bundle --minify --global-name=YuControls --outfile=controls.min.js
```

### Updating the intro type

The homepage embeds a Recursive subset for the introductory paragraph and quote so line breaks are stable before the full variable face arrives. When the copy changes, regenerate `art/RecursiveIntro.woff2` with fontTools and Brotli from the repository root. The complete Recursive face remains the fallback and powers the interactive type specimen.

```sh
python3 - <<'PY'
from pathlib import Path
from re import sub
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

copy = Path('src/content/intro.html').read_text().split('<div class="profile">')[1]
font = TTFont('static/fonts/Recursive.woff2', recalcTimestamp=False)
options = subset.Options()
options.layout_features = ['kern', 'liga', 'calt', 'rlig']
options.hinting = False
options.recalc_timestamp = False
glyphs = subset.Subsetter(options=options)
glyphs.populate(text=sub('<[^>]+>', '', copy).strip())
glyphs.subset(font)
axes = dict(MONO=0, slnt=0, CRSV=0.5, CASL=0, wght=(400, 510))
intro = instantiateVariableFont(font, axes, inplace=True)
intro.flavor = 'woff2'
intro.save('art/RecursiveIntro.woff2')
PY
```
