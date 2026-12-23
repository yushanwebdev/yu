"""Read-only synthetic checks against a configured public deployment or local build."""
import os
from shutil import which
from urllib.parse import urlsplit

from playwright.sync_api import Error, sync_playwright


def monitor(browser, origin):
    checks = {
        "/": ("Programmer", ".clock-ready.wave-ready .place time[datetime]"),
        "/design/": ("YU Design System", "#guide #writing.flow"),
        "/finding-font/": ("Finding Font", ".type-ready .dial"),
        "/tedx-colombo-2025/": ("TEDx Colombo 2025", ".reading-ready button.shot"),
    }
    failed = []
    for route, (title, selector) in checks.items():
        page = browser.new_page(reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append("uncaught script error"))
        page.on("requestfailed", lambda req: errors.append(f"{req.resource_type} failed"))
        page.on("response", lambda res: errors.append(f"HTTP {res.status} on {res.request.resource_type}")
                if res.status >= 400 else None)
        try:
            page.goto(origin + route, timeout=30000)
            if page.url != origin + route or title not in page.locator("h1").inner_text(timeout=5000):
                errors.append("unexpected page")
            page.locator(selector).first.wait_for(state="visible", timeout=5000)
            metrics = page.evaluate("""() => {
              const navigation = performance.getEntriesByType('navigation')[0];
              return {
                ttfb: Math.round(navigation.responseStart),
                load: Math.round(navigation.loadEventEnd),
                fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0)
              };
            }""")
            print(f"{route} TTFB {metrics['ttfb']} ms, load {metrics['load']} ms, "
                  f"FCP {metrics['fcp'] or 'unavailable'} ms", flush=True)
        except Error as error:
            errors.append(f"page or required control unavailable ({type(error).__name__})")
        finally:
            page.close()
        if errors:
            failed.append(f"{route} {', '.join(sorted(set(errors)))}")
    if failed:
        raise SystemExit("\n".join(failed))


if __name__ == "__main__":
    origin = os.environ.get("SITE_ORIGIN", "").rstrip("/")
    url = urlsplit(origin)
    local = url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1") and not os.getenv("CI")
    if (not url.hostname or (url.scheme != "https" and not local) or url.username is not None
            or url.path or url.query or url.fragment):
        raise SystemExit("Set SITE_ORIGIN to the canonical HTTPS origin without a path or credentials.")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        monitor(browser, origin)
        browser.close()
