# YU · Yushan Fernando

[Yushan’s personal website](https://yushanweb.dev/) uses TypeScript and [yuweb](https://github.com/yushanwebdev/yuweb) to generate static HTML. The [YU design system](src/shared/design-system/) defines the visual style. [UI SDK](https://ui-sdk.dev/) handles interactions.

Explore the colours, typography and interactive components in the [live design reference](https://yushanweb.dev/design/).

## Run locally

Use Node.js 24. No environment file is required.

```sh
npm ci
npm run dev
```

Open the URL printed by `npm run dev` to view the local homepage. For the local design reference, open `/design/` on the same server. Refresh after the server rebuilds.

## Build and check

| Command | Purpose |
| --- | --- |
| `npm run check` | Check formatting, lint, types, build, Node tests and size budgets |
| `npm run test:design` | Check tokens, shared styles and page structure |
| `npm run build` | Generate the static site in `dist/` |
| `npm run serve` | Serve the last build locally |

For browser, accessibility and visual checks, build first and run these commands in a Python virtual environment.

```sh
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
python3 tests/browser.py
python3 tests/quality.py
```

See [all scripts](package.json), [Git conventions](tests/tools/) and the [CI workflow](.github/workflows/ci.yml) for individual checks.

## Where to make changes

| Location | Contents |
| --- | --- |
| [Routes](src/routes/) and [layouts](src/layouts/) | Page composition and the shared document shell |
| [Features](src/features/) | Components, browser behaviour, styles and tests |
| [Content](src/content/) | Homepage introduction, articles and metadata |
| [Shared code](src/shared/) | Design tokens, UI primitives and utilities |
| [Artwork](art/) and [static files](static/) | Inline artwork, public images, fonts and vendor bundles |

The [architecture tests](tests/checks/architecture.test.ts) define the import boundaries.

### Rebuild assets

These assets are checked in. The regular build uses them as supplied.

- After editing the [introductory copy](src/content/intro.html), run `npm run rebuild:intro`. Install its dependencies once in your Python environment with `python3 -m pip install fonttools==4.61.1 brotli==1.2.0`.
- After adding or replacing a [certificate](static/assets/certifications/), run `npm run rebuild:certificates` with ImageMagick 7 installed.
- To refresh the UI SDK bundles, run `npm run rebuild:sdk`. The [script](tools/rebuild-sdk.sh) downloads pinned packages into a temporary directory.

## Deployment and licences

[GitHub Actions](.github/workflows/ci.yml) publishes Cloudflare Pages previews for passing pull requests from this repository. Merges into `main` deploy to production after checks pass. For a manual build, set `SITE_ORIGIN` to the canonical HTTPS origin and publish only `dist/`.

The repository includes a [yuweb snapshot](https://github.com/yushanwebdev/yuweb/tree/20e34fc5859a7982e31efa9cfee887beae4bf02a/packages/framework), [UI SDK](static/vendor/LICENSE.txt), [Chakra Petch](static/fonts/ChakraPetch-OFL.txt) and [Recursive](static/fonts/OFL.txt). Company and course provider logos belong to their respective owners.
