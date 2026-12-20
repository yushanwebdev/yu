"""Optional interaction checks. Run after npm run build with Python Playwright installed."""
import re
import subprocess
from shutil import which
from playwright.sync_api import sync_playwright, expect


def check(browser, origin, js):
    page = browser.new_page(java_script_enabled=js, reduced_motion="reduce", color_scheme="light",
                            viewport={"width": 1440, "height": 960})
    page.set_default_timeout(15000)
    page.set_default_navigation_timeout(45000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda res: errors.append(res.url) if res.status >= 400 else None)
    find = page.locator
    control = page.get_by_role("button", name="Dark mode", exact=True)
    for route in ["/", "/finding-font/", "/tedx-colombo-2025/"]:
        page.goto(origin + route)
        page.evaluate("document.fonts.ready")
        expect(find("h1")).to_be_visible()
        if js:
            expect(control).to_have_attribute("aria-pressed", "false")
            expect(control.locator(".yu-mark")).to_have_css("opacity", "1")
            expect(find("header button")).to_have_count(1)
            expect(find("header a, #menu, .return")).to_have_count(0)
        else:
            expect(find(".yu-nav")).to_be_hidden()
        for width in (320, 390, 480, 481, 740, 768, 1024, 1440):
            page.set_viewport_size({"width": width, "height": 920})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, width)
        if not js:
            if route == "/":
                expect(find("#writing a.piece:visible")).to_have_count(3)
                expect(find(".motion")).to_be_hidden()
            elif route == "/finding-font/":
                expect(find(".type-comparison")).to_be_visible()
            else:
                expect(find("a.shot:visible")).to_have_count(7)
    page.goto(origin + "/")
    for scheme, background in [("light", "rgb(248, 247, 243)"), ("dark", "rgb(14, 14, 14)")]:
        page.emulate_media(color_scheme=scheme)
        expect(find("body")).to_have_css("background-color", background)
        if js:
            expect(control).to_have_attribute("aria-pressed", str(scheme == "dark").lower())
            assert page.evaluate("localStorage.getItem('yu.finish')") is None
    if js:
        expect(find(".place time")).to_have_attribute("datetime", re.compile(r"^\d{2}:\d{2}$"))
        expect(find("#second")).to_have_attribute("transform", re.compile(r"^rotate\("))
        expect(find(".motion")).to_have_text("Play")
        find(".motion").click()
        expect(find(".motion")).to_have_text("Pause")
        find(".motion").click()
        expect(control).to_have_attribute("aria-pressed", "true")
        control.press("Space")
        expect(control).to_have_attribute("aria-pressed", "false")
        expect(find(".motion")).to_have_text("Play")
        assert control.evaluate(
            "el => getComputedStyle(el).transitionDuration") == "0s"
        page.emulate_media(color_scheme="light")
        page.emulate_media(color_scheme="dark")
        expect(find("body")).to_have_css("background-color", "rgb(248, 247, 243)")
        page.reload()
        expect(control).to_have_attribute("aria-pressed", "false")
        expect(find("html")).to_have_attribute("data-theme", "graphite-light")
        find("#writing h2").focus()
        page.keyboard.press("Tab")
        expect(find("[data-item=expo] a.piece .cover")).to_be_visible()
        for row in find("#writing .piece:visible").all():
            row.hover()
            expect(row.locator(".cover")).to_have_css("opacity", "1")
    expo_url = "https://expo.dev/blog/why-i-gave-expo-a-second-chance"
    # Check the browser's navigation without contacting the external site.
    page.context.route(expo_url, lambda route: route.fulfill(content_type="text/html", body="Expo"))
    with page.expect_popup() as article:
        find("[data-item=expo] a.piece").click()
    expect(article.value).to_have_url(expo_url)
    article.value.close()
    expect(page.get_by_role("dialog")).to_have_count(0)
    find('[data-item=font] a.piece').click()
    expect(find("h1")).to_contain_text("Finding Font")
    if js:
        expect(find("html")).to_have_attribute("data-theme", "graphite-light")
        control.press("Enter")
        expect(control).to_have_attribute("aria-pressed", "true")
        expect(find("html")).to_have_attribute("data-theme", "graphite-dark")
        expect(find(".yu-tip")).to_have_text("Hold to go back")
        expect(find(".yu-tip")).to_have_css("opacity", "1")
        expect(find(".yu-tip")).to_have_css("opacity", "0")
        dial = page.get_by_role("slider", name="Monospace amount")
        dial.press("PageUp")
        expect(dial).to_have_attribute("aria-valuenow", "35")
        dial.press("Home")
        dial.press("ArrowDown")
        expect(dial).to_have_attribute("aria-valuenow", "0")
        dial.press("End")
        expect(dial).to_have_attribute("aria-valuenow", "100")
        find(".reset").click()
        expect(dial).to_have_attribute("aria-valuenow", "25")
        # Exercise the SDK drag and cancel flow in the actual page.
        box = dial.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y - 45, steps=3)
        expect(dial).to_have_attribute("aria-valuenow", "55")
        page.keyboard.press("Escape")
        page.mouse.up()
        expect(dial).to_have_attribute("aria-valuenow", "25")
        find(".specimen summary").click()
        weight = find('input[data-tag="wght"]')
        weight.press("End")
        expect(find('.specimen details output').first).to_have_text("1000")
        find(".reset").click()
        expect(weight).to_have_value("550")
        find(".next-story").hover()
        expect(find(".next-story .cover")).to_be_visible()
    find(".next-story").click()
    expect(find("h1")).to_contain_text("TEDx Colombo 2025")
    if js:
        expect(control).to_have_attribute("aria-pressed", "true")
        page.evaluate("""() => {
          window.pulses = [];
          Object.defineProperty(navigator, 'vibrate', {
            value: ms => window.pulses.push(ms), configurable: true
          });
        }""")
        control.click()
        expect(find("html")).to_have_attribute("data-theme", "graphite-light")
        expect(find(".yu-tip")).to_have_css("opacity", "1")
        assert page.evaluate("window.pulses") == [8]
        find("button.shot").first.click()
        expect(find(".zoom:visible img")).to_have_attribute("src", find("button.shot img").first.evaluate("img=>img.src"))
        page.keyboard.press("Escape")
        page.set_viewport_size({"width": 390, "height": 844})
        header = find(".yu-nav")
        # Cancelling a hold must also consume the browser's following click.
        box = control.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        expect(header).to_have_attribute("data-phase", "ready")
        expect(find(".yu-caption")).to_have_count(0)
        expect(find(".yu-tip")).to_have_css("opacity", "0")
        expect(find(".yu-return")).to_have_css("opacity", "1")
        page.mouse.move(x + 65, y)
        page.mouse.up()
        assert page.evaluate("window.pulses") == [8, 18]
        expect(page).to_have_url(origin + "/tedx-colombo-2025/")
        expect(control).to_have_attribute("aria-pressed", "false")
        control.focus()
        # Deliver an early release after the ready frame, as on a busy main thread.
        control.evaluate("""button => {
          const down = new KeyboardEvent('keydown', {key: ' ', bubbles: true});
          button.dispatchEvent(down);
          const up = new KeyboardEvent('keyup', {key: ' ', bubbles: true});
          Object.defineProperty(up, 'timeStamp', {value: down.timeStamp + 380});
          window.releaseEarly = () => button.dispatchEvent(up);
        }""")
        expect(header).to_have_attribute("data-phase", "ready")
        page.evaluate("window.releaseEarly()")
        expect(header).to_have_attribute("data-phase", "short")
        expect(control).to_have_attribute("aria-pressed", "false")
        page.keyboard.down("Space")
        expect(header).to_have_attribute("data-phase", "ready")
        page.keyboard.press("Escape")
        page.keyboard.up("Space")
        expect(header).to_have_attribute("data-phase", "rest")
        expect(control).to_have_attribute("aria-pressed", "false")
        assert page.evaluate("window.pulses") == [8, 18]
        page.evaluate("Object.defineProperty(navigator, 'vibrate', {value: undefined})")
        page.mouse.move(x, y)
        page.mouse.down()
        expect(header).to_have_attribute("data-phase", "ready")
        page.mouse.up()
        expect(page).to_have_url(origin + "/#writing")
        expect(control).to_have_attribute("aria-pressed", "false")
        control.click()
        expect(find(".yu-nav")).to_have_attribute("data-phase", "rest")
        expect(control.locator(".yu-mark")).to_have_css("opacity", "1")
        expect(find("body")).to_have_css("background-color", "rgb(14, 14, 14)")
        find('[data-item=font] a.piece').click()
        control.press("ArrowLeft")
        expect(page).to_have_url(origin + "/#writing")
        expect(control).to_have_attribute("aria-pressed", "true")
    page.goto(origin + "/#about")
    expect(find("#about h2")).to_be_in_viewport()
    assert not errors, errors
    print("Passed with JavaScript", "enabled" if js else "disabled")
    page.close()


if __name__ == "__main__":
    server = subprocess.Popen(["node", "vendor/yuweb/src/cli.ts", "serve", "--port", "0"],
                              stdout=subprocess.PIPE, text=True)
    try:
        origin = server.stdout.readline().split()[-1].rstrip("/")
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=which("chromium"))
            for js in (True, False):
                check(browser, origin, js)
            browser.close()
    finally:
        server.terminate()
        server.wait()
