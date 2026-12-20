"""Audit the built site and compare its rendering with reviewed thumbnails."""
import argparse
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from shutil import which
import subprocess

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

BASELINES = Path("tests/visual")
REPORT = Path("test-results/visual")
THEMES = ("graphite-dark", "graphite-light")
ROUTES = ("/", "/finding-font/", "/tedx-colombo-2025/")

# Only decorative margin lettering is exempt from text contrast. Still run all
# other rules on the entire document, including aria-hidden focusability.
AUDIT = """
async () => {
  const tags = ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
  const result = await axe.run(document, {
    runOnly: {type: 'tag', values: tags}, resultTypes: ['violations'],
    elementRef: true
  });
  return result.violations.flatMap(rule => rule.nodes
    .filter(n => !(rule.id === 'color-contrast' &&
                   n.element.closest('.syntax[aria-hidden="true"] [data-travel]')))
    .map(n => [rule.id, n.target.join(' '), n.failureSummary].join(' ')));
}
"""


def compare(page, name, update):
    shot = page.screenshot(full_page=True, animations="disabled", caret="hide")
    full = Image.open(BytesIO(shot)).convert("RGB")
    # Downsample to reduce sensitivity to antialiasing and CPU differences.
    width = 360 if full.width > 600 else 195
    current = full.resize((width, round(full.height * width / full.width)), Image.Resampling.BOX)
    baseline = BASELINES / (name + ".png")
    if update:
        BASELINES.mkdir(parents=True, exist_ok=True)
        current.save(baseline)
        return []
    if not baseline.exists():
        return [f"Missing baseline {baseline}"]
    expected = Image.open(baseline).convert("RGB")
    reason = f"size changed from {expected.size} to {current.size}"
    if current.size == expected.size:
        delta = ImageChops.difference(expected, current)
        red, green, blue = delta.split()
        largest = ImageChops.lighter(red, ImageChops.lighter(green, blue))
        changed = sum(largest.histogram()[33:]) / (current.width * current.height)
        if changed <= 0.005:
            return []
        reason = f"{changed:.2%} of pixels changed (limit 0.5%)"
        REPORT.mkdir(parents=True, exist_ok=True)
        delta.save(REPORT / (name + "-diff.png"))
    REPORT.mkdir(parents=True, exist_ok=True)
    expected.save(REPORT / (name + "-expected.png"))
    current.save(REPORT / (name + "-actual.png"))
    return [f"{name}: {reason}, see {REPORT}"]


def freeze_reveal(page):
    """Hold the circular reveal before it reaches the page content."""
    page.evaluate("""() => {
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = update => {
        const transition = start(update);
        window.earlyReveal = transition.ready.then(() => {
          const reveal = document.getAnimations().find(a => a.animationName === 'yu-reveal');
          reveal.pause();
          reveal.currentTime = 80;
          return reveal.ready.then(() => true);
        });
        return transition;
      };
    }""")


def check_cover_reveal(page):
    """A moving cover must show a single frame inside and outside the theme reveal."""
    if not page.evaluate("Boolean(document.startViewTransition)"):
        return
    stage = page.locator(".covers")
    stage.evaluate('el => el.scrollIntoView({block:"center", behavior:"instant"})')
    page.emulate_media(reduced_motion="no-preference")
    freeze_reveal(page)
    # Only compare the opaque artwork, excluding the changing page background.
    box = stage.bounding_box()
    probe = {"x": round(box["x"] + box["width"] * .25), "width": round(box["width"] * .5),
             "y": round(box["y"] + box["height"] * .35), "height": round(box["height"] * .3)}
    for direction in ("next", "previous"):
        page.locator(".captions ." + direction).evaluate("""button => {
            button.click();
            window.slide = document.querySelector('#writing').getAnimations({subtree: true});
            for (const a of slide) { a.pause(); a.currentTime = 60; }
        }""")
        page.locator(".yu-orb").click()
        page.evaluate("window.earlyReveal")
        page.evaluate("for (const a of slide) a.currentTime = 180")
        during = Image.open(BytesIO(page.screenshot(clip=probe))).convert("RGB")
        page.evaluate("document.getAnimations().find(a => a.animationName === 'yu-reveal').finish()")
        page.wait_for_function("!document.documentElement.classList.contains('yu-reveal')")
        after = Image.open(BytesIO(page.screenshot(clip=probe))).convert("RGB")
        delta = ImageChops.difference(during, after).convert("L")
        assert sum(delta.histogram()[33:]) < delta.width * delta.height * .01, (direction, "split cover")
        page.evaluate("for (const a of slide) a.finish()")
    page.evaluate("delete document.startViewTransition")
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("window.scrollTo({top:0, behavior:'instant'})")


def check_article_fade(page, route):
    """Sample the cover seam during both transitions, independent of machine speed."""
    page.emulate_media(reduced_motion="no-preference")
    # Check the native circular reveal, then exercise the fallback for older browsers.
    if page.evaluate("Boolean(document.startViewTransition)"):
        freeze_reveal(page)
        # Sample the artwork to the left of the capsule, clear of its own crossfade.
        probe = {"x": page.viewport_size["width"] // 2 - 115, "y": 46, "width": 12, "height": 10}
        if route == "/finding-font/":
            # The backdrop can change while the A stays frozen. Check inside its right stroke.
            probe = page.locator(".draft").evaluate("""svg => {
              const point = new DOMPoint(490, 140).matrixTransform(svg.getScreenCTM());
              return {x: Math.round(point.x) - 3, y: Math.round(point.y) - 3, width: 6, height: 6};
            }""")
        for theme in ("graphite-dark", "graphite-light"):
            before = Image.open(BytesIO(page.screenshot(clip=probe))).convert("RGB")
            page.locator(".yu-orb").click()
            expect(page.locator("html")).to_have_attribute("data-theme", theme)
            page.evaluate("window.earlyReveal")
            early = Image.open(BytesIO(page.screenshot(clip=probe))).convert("RGB")
            delta = ImageChops.difference(before, early).convert("L").getextrema()
            assert delta[0] >= 16, (route, theme, "cover unchanged at 80 ms", delta)
            page.evaluate("document.getAnimations().find(a => a.animationName === 'yu-reveal').finish()")
            page.wait_for_function("!document.documentElement.classList.contains('yu-reveal')")
            expect(page.locator(".yu-mark")).to_have_css("opacity", "1")
            # The theme action is offset to the right inside the capsule.
            assert page.locator(".yu-orb").evaluate("""button => {
              const box = button.getBoundingClientRect();
              const origin = document.documentElement.style.getPropertyValue('--yu-origin');
              const [x, y] = origin.split(' ').map(parseFloat);
              return Math.abs(x - box.x - box.width / 2) < 1 &&
                     Math.abs(y - box.y - box.height / 2) < 1;
            }"""), (route, theme)
        page.evaluate("document.startViewTransition = undefined")
    cover = page.locator(".front").bounding_box()
    edge = round(cover["y"] + cover["height"])
    for direction in ("dark", "light"):
        page.locator(".yu-orb").evaluate("""button => {
          button.click();
          const transitions = document.getAnimations().filter(a => a instanceof CSSTransition);
          const background = transitions.find(a => a.effect.target === document.body &&
                                                 a.transitionProperty === 'background-color');
          if (!background) throw Error('Missing article background transition');
          const time = background.effect.getTiming().duration * 0.2;
          for (const animation of transitions) {
            animation.pause();
            animation.currentTime = time;
          }
        }""")
        # The last cover pixel should already blend into the page below it.
        strip = page.screenshot(clip={"x": page.viewport_size["width"] // 2, "y": edge - 1,
                                      "width": 1, "height": 3})
        pixels = Image.open(BytesIO(strip)).convert("RGB")
        above, below = pixels.getpixel((0, 0)), pixels.getpixel((0, 2))
        assert max(abs(a - b) for a, b in zip(above, below)) <= 8, (route, direction, above, below)
        page.evaluate("document.getAnimations().forEach(a => a.finish())")
    page.evaluate("delete document.startViewTransition")
    page.emulate_media(reduced_motion="reduce")


def audit(browser, origin, check, update):
    errors = []
    for route in ROUTES:
        page = browser.new_page(reduced_motion="reduce", viewport={"width": 1440, "height": 960})
        page.clock.set_fixed_time(datetime(2026, 1, 1, 7, 4, 30, tzinfo=timezone.utc))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin + route)
        control = page.get_by_role("button", name="Dark mode", exact=True)
        expect(control).to_be_visible()
        page.wait_for_selector({"/": ".wave-ready", "/finding-font/": ".type-ready",
                                "/tedx-colombo-2025/": ".reading-ready"}[route])
        if check != "visual":
            page.add_script_tag(path="node_modules/axe-core/axe.min.js")
        for width, height in [(1440, 960), (390, 844)]:
            page.set_viewport_size({"width": width, "height": height})
            for theme in THEMES:
                name = f"{route.strip('/') or 'home'}-{width}-{theme}"
                pressed = str(theme == "graphite-dark").lower()
                if control.get_attribute("aria-pressed") != pressed:
                    control.click()
                expect(control).to_have_attribute("aria-pressed", pressed)
                page.mouse.move(0, 0)
                control.blur()
                page.evaluate("""async () => {
                  await document.fonts.ready;
                  await Promise.all([...document.images].filter(i => i.src).map(i => {
                    i.loading = 'eager';
                    return i.decode();
                  }));
                  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                }""")
                if check != "accessibility":
                    errors.extend(compare(page, name, update))
                if check != "visual":
                    errors.extend(f"{name}: {issue}" for issue in page.evaluate(AUDIT))
                print("Audited", name, flush=True)
            if check != "accessibility":
                if route == "/":
                    check_cover_reveal(page)
                else:
                    check_article_fade(page, route)
        page.close()
    if errors:
        raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--update", action="store_true", help="replace local visual baselines")
    parser.add_argument("--check", choices=["all", "accessibility", "visual"], default="all")
    args = parser.parse_args()
    if args.update and args.check == "accessibility":
        parser.error("--update requires visual comparisons")
    server = subprocess.Popen(["node", "vendor/yuweb/src/cli.ts", "serve", "--port", "0"],
                              stdout=subprocess.PIPE, text=True)
    try:
        origin = server.stdout.readline().split()[-1].rstrip("/")
        with sync_playwright() as pw:
            # Keep glyph edges independent of the runner's LCD subpixel layout.
            browser = pw.chromium.launch(executable_path=which("chromium"), args=["--disable-lcd-text"])
            audit(browser, origin, args.check, args.update)
            browser.close()
    finally:
        server.terminate()
        server.wait()
