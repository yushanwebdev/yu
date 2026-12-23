# YU Design System

Use YU for visual identity, UI SDK for interactive controls and yuweb for static delivery. Start with the existing feature and its public entry point. Keep the writing, artwork and career history in focus. Orange marks a point of interest, a change of state or a way forward.

## See the system

Run `npm run dev` and open `/design/` on the local server. Use YU to switch Graphite themes. Select a swatch to copy a CSS variable on a secure origin. The numbers are the rendered sRGB colours. Try the same Cover Flow, certificate viewer and career dial used on the homepage. The homepage footer links to this public page. Its floating chevron returns home. The page is included in the sitemap. Its assets load only on that route.

## Where to edit

| Scope | Source | Change here |
| --- | --- | --- |
| YU brand kit | [tokens.json](src/shared/design-system/tokens.json) | Shared palette, theme aliases, type roles, spacing and base motion |
| Web build | [brand.ts](tools/brand.ts) | Select the foundations the website uses. The build emits `--yf-*` in `site.css`. |
| Website | [tokens.css](src/shared/design-system/tokens.css) | Reading surfaces, type scale, state colours, layout and motion roles |
| Components | [Features](src/features/) | Local geometry, interaction and artwork |
| Reference | [Design route](src/routes/design.ts) | Compose the actual components and show the roles in use |

The portable JSON is the source for the separate YU kit. Its Graphite Metal palette supplies the light foundations. The website uses warmer reading paper and brighter dark text for long articles. Racing remains available to the kit only. The website follows device appearance until a reader chooses Light or Dark.

To check an existing offline kit, run `npm run brand:check -- /path/to/yushan-brand`. It compares the two JSON documents without modifying them. For a kit release, review any differences, copy the canonical file into the kit as `tokens.json`, run the kit's `python src/build.py` there and repeat the check. The site build never needs the external kit. Its JSON stays out of browser requests.

## Choose a role

| Use | CSS custom properties |
| --- | --- |
| Page, raised surface and hover fill | `--paper`, `--panel`, `--hover` |
| Headings, reading, secondary copy and metadata | `--ink`, `--prose`, `--soft`, `--muted` |
| Dividers and fine rules | `--line`, `--hair` |
| Punctuation, progress and selected position | `--accent`, `--selection-mark` |
| Small text on paper | `--interactive-text` for hover and focus, `--selection-text` for the active item |
| Floating YU symbol | `--mark-ink`, `--mark-accent` |
| Controls | `--control-size` for a 44px target and `--focus-ring` for keyboard navigation |

Signal Orange (#EB500E) has insufficient contrast for normal text on light paper. Keep ordinary links legible with ink and an underline. Use text, position or shape alongside colour for state. Keep provider logos, metallic reflections, illustrations and the wave's optical gradients local to their artwork.

## Typography and rhythm

- Use Chakra Petch SemiBold (600) for display and Medium (500) for titles and actions. Use `--hero-size`, `--headline-size` and `--subhead-size` for responsive headings.
- Use Recursive Sans for body copy. The intro starts at 16px. Article paragraphs use 18px with 1.75 leading. Use Recursive's MONO axis for labels and dates. Keep the fallback face metrics aligned with the local fonts.
- The page occupies 88% of the viewport up to 780px, with a 680px article measure. Use `--yf-space-1` through `--yf-space-9` for the scale shown in the reference. Homepage sections share one 96px gap that becomes 64px on compact layouts.

## Motion

| Interaction | Role | Timing |
| --- | --- | --- |
| Small hover feedback | `--step` | 160ms |
| Theme reveal and article fallback fade | `--theme-reveal`, `--theme-crossfade` | 510ms and 290ms |
| YU capsule | `--nav-resize` | 480ms |
| Cover Flow and native story transition | `--cover-slide`, `--page-turn` | Both 420ms, with independent easing |
| Certificate pages and viewer entry | `--index-slide`, `--index-enter` | 420ms and 300ms |
| Company indicator and role change | `--tab-slide`, `--role-change` | 380ms and 320ms |

Keep transforms separate from theme colour transitions. Respect reduced motion, retain the wave pause control and verify the active cover after history navigation. The reference uses the same interaction code as the homepage.

## Review a change

1. Run `npm run check`. It checks token references, shared colour literals, imports, links, reproducibility and transfer budgets.
2. After building, run `python3 tests/browser.py` and `python3 tests/quality.py`. Check the guide at 320px, both themes, keyboard control, article navigation and motion. Inspect visual differences before updating a baseline.
3. Follow the [performance checks](README.md#pull-request-checks) on the homepage, both articles and the design system page. Aim for 100 in all four Lighthouse categories. Keep the median Total Blocking Time at or below 50ms for each page and device.
