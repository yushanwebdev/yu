"""Optional interaction checks. Run after npm run build with Python Playwright installed."""
import re
import subprocess
from io import BytesIO
from shutil import which
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, expect


def check_menu_load(browser, origin):
    """Hold the SDK until the first paint, then check that upgrading cannot move YU."""
    page = browser.new_page(viewport={"width": 390, "height": 844}, color_scheme="light",
                            reduced_motion="no-preference", is_mobile=True, has_touch=True)
    page.add_init_script("localStorage.setItem('yu.finish', 'graphite-dark')")
    held = []
    page.route("**/vendor/*sdk.min.js", lambda route: held.append(route))
    nav = page.locator(".yu-nav")
    mark = nav.locator(".yu-mark")
    for path, previous, arrival in [
        ("/", None, None), ("/finding-font/", None, None), ("/tedx-colombo-2025/", None, None),
        ("/design/", None, None), ("/design/", "/", "expand"), ("/", "/design/", "collapse"),
        ("/finding-font/", "/", "expand"), ("/tedx-colombo-2025/", "/finding-font/", None),
        ("/#writing", "/tedx-colombo-2025/", "collapse"),
    ]:
        page.goto(origin + path, referer=origin + previous if previous else None, wait_until="commit")
        expect(mark).to_be_visible()
        expect(page.locator("html")).to_have_attribute("data-theme", "graphite-dark")
        assert page.locator("html").get_attribute("data-yu-arrival") == arrival
        # Any intentional motion must run before the deferred scripts arrive.
        nav.evaluate("el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished))")
        expect(nav).to_have_css("width", "60px" if path in ("/", "/#writing") else "110px")
        before = mark.bounding_box()
        held.pop().continue_()
        expect(page.get_by_role("button", name="Dark mode")).to_have_attribute("aria-pressed", "true")
        assert mark.bounding_box() == before, path
        assert nav.evaluate("el => el.getAnimations({subtree:true}).length") == 0, path
    page.close()


def check_cover_startup(browser, origin):
    """Delay the carousel module and check the first cover's actual rectangle."""
    for width, height in [(390, 844), (1440, 960)]:
        page = browser.new_page(viewport={"width": width, "height": height})
        held = []
        page.route("**/assets/modules/home-*.js", lambda route: held.append(route))
        page.goto(origin + "/", wait_until="commit")
        first = page.locator('#writing article:first-child .cover')
        expect(first).to_be_visible()
        page.wait_for_function('document.readyState !== "loading"')
        page.evaluate("document.fonts.ready")
        before = first.bounding_box()
        held.pop().continue_()
        active = page.locator('.covers [data-pos="0"] .cover')
        expect(active).to_be_visible()
        after = active.bounding_box()
        assert all(abs(before[key] - after[key]) < 1 for key in before), (width, before, after)
        page.close()


def check_page_transitions(browser, origin):
    """Inspect actual browser snapshots before the transition can finish."""
    page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="no-preference")
    page.add_init_script("""addEventListener("pagereveal", event => {
      const t = event.viewTransition;
      window.motion = t ? t.ready.then(() => {
        const animations = document.getAnimations().filter(a => a.effect.pseudoElement);
        return {
          types: [...t.types],
          names: animations.map(a => a.animationName),
          parts: animations.map(a => a.effect.pseudoElement),
          nav: getComputedStyle(document.querySelector(".yu-nav")).viewTransitionName
        };
      }) : null;
      window.settled = t?.finished;
    });""")

    def visit(selector, path, kind):
        page.locator(selector).click()
        expect(page).to_have_url(origin + path)
        page.wait_for_function("Object.hasOwn(window, 'motion')")
        motion = page.evaluate("window.motion")
        if kind is None:
            assert motion is None, motion
            return
        assert motion and kind in motion["types"], (path, motion)
        assert motion["nav"] == "page-nav", motion
        if kind == "story":
            for part in ("group", "old", "new"):
                assert f"::view-transition-{part}(story-cover)" in motion["parts"], motion
        else:
            assert {"read-in", "read-out"} <= set(motion["names"]), motion
        page.evaluate("window.settled")

    page.goto(origin + "/#writing")
    page.locator(".captions .next").click()
    visit('.covers [data-pos="0"]', "/tedx-colombo-2025/", "story")
    visit(".yu-back", "/#writing", "story")
    expect(page.locator('.covers [data-pos="0"]')).to_have_accessible_name("TEDx Colombo 2025")
    page.set_viewport_size({"width": 1440, "height": 960})
    page.locator(".captions .previous").click()
    visit("#writing a.piece:visible", "/finding-font/", "story")
    visit(".next-story", "/tedx-colombo-2025/", "next-article")
    page.emulate_media(reduced_motion="reduce")
    visit(".yu-back", "/#writing", None)
    page.close()


def check_mobile_return(browser, origin):
    """Check actual paint order as well as hit testing on both return paths."""
    page = browser.new_page(viewport={"width": 393, "height": 852}, is_mobile=True,
                            has_touch=True, color_scheme="dark", reduced_motion="no-preference")
    page.add_init_script("""addEventListener('pagereveal', e => {
        window.revealed = e.viewTransition?.finished;
    });""")
    page.goto(origin + "/#writing")
    active = page.locator('.covers [data-pos="0"]')

    def check_front(title):
        expect(active).to_have_accessible_name(title)
        page.evaluate("window.revealed")
        page.evaluate("document.fonts.ready")
        active.tap(trial=True)
        assert active.evaluate("""front => {
            const {x, y, width, height} = front.getBoundingClientRect();
            return [.12, .5, .88].every(offset => front.contains(
                document.elementFromPoint(x + width * offset, y + height / 2)));
        }"""), title

        # Hiding the neighbours should leave the centre artwork unchanged.
        box = active.bounding_box()
        clip = {key: value + (8 if key in ("x", "y") else -16) for key, value in box.items()}
        before = Image.open(BytesIO(page.screenshot(clip=clip))).convert("RGB")
        hide = page.add_style_tag(content='.covers button:not([data-pos="0"]){visibility:hidden}')
        alone = Image.open(BytesIO(page.screenshot(clip=clip))).convert("RGB")
        hide.evaluate("node => node.remove()")
        delta = ImageChops.difference(before, alone).convert("L")
        assert sum(delta.histogram()[32:]) < before.width * before.height * .01, title

    for title, path in [("Finding Font", "/finding-font/"), ("TEDx Colombo 2025", "/tedx-colombo-2025/")]:
        active.tap()
        expect(page).to_have_url(origin + path)
        page.evaluate("window.revealed")
        if path == "/finding-font/":
            page.go_back(wait_until="commit")
        else:
            page.locator(".yu-back").tap()
        expect(page).to_have_url(origin + "/#writing")
        check_front(title)
        # Reproduce a restored layer that lost the parent's 3D projection.
        flat = page.add_style_tag(content=".covers{transform-style:flat;perspective:none}")
        check_front(title)
        flat.evaluate("node => node.remove()")
        page.locator(".captions .next").tap()
    page.close()


def check_colombo_clock(browser, origin):
    """Colombo's clock must not inherit the visitor's time zone."""
    page = browser.new_page(timezone_id="America/New_York", reduced_motion="reduce")
    page.clock.set_fixed_time("2026-06-30T18:30:15Z")
    page.goto(origin + "/")
    clock = page.locator(".place time")
    expect(clock).to_have_attribute("datetime", "00:00")
    expect(clock).to_have_text("12:00 am")
    expect(page.locator("#second")).to_have_attribute("transform", "rotate(90 12 12)")
    page.clock.set_fixed_time("2026-07-01T06:30:30Z")
    expect(clock).to_have_attribute("datetime", "12:00")
    expect(clock).to_have_text("12:00 pm")
    page.close()


def check_cover_flow(browser, origin):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.goto(origin + "/#writing")
    active = page.locator('.covers [aria-pressed=true]')
    expect(active).to_have_accessible_name("Finding Font")
    page.evaluate("document.fonts.ready")
    expect(page.locator(".flow .position")).to_be_hidden()
    for direction in ("previous", "next"):
        arrow = page.locator(".captions ." + direction).bounding_box()
        assert min(arrow["width"], arrow["height"]) >= 44, direction
    caption_height = page.locator(".captions").bounding_box()["height"]
    # Raw CDP input skips Playwright's actionability checks. Wait for the
    # #writing scroll to settle on a tappable cover before measuring it.
    active.tap(trial=True)
    # Scrub the actual transitions to check the overlap independently of CPU speed.
    for direction in ("next", "previous"):
        assert page.locator("#writing").evaluate("""(root, direction) => {
            const front = root.querySelector('.covers [aria-pressed=true]');
            const {left, top, width, height} = front.getBoundingClientRect();
            root.querySelector('.captions .' + direction).click();
            const animations = root.getAnimations({subtree: true});
            for (const a of animations) a.currentTime = 0;
            const caption = root.querySelector('article:not([hidden])');
            const visible = getComputedStyle(caption).opacity === '1' &&
              [0.1, 0.9].every(x => front.contains(
                document.elementFromPoint(left + width * x, top + height / 2)));
            // The incoming edge must cross the middle continuously. Sample
            // the visible seam, since bounding boxes miss a depth-order jump.
            const incoming = root.querySelector('.covers [aria-pressed=true]');
            const sign = direction === 'next' ? 1 : -1;
            const slide = animations.find(a => a.effect.target === incoming && a.transitionProperty === 'transform');
            const duration = slide.effect.getTiming().duration;
            let edge = 1;
            for (let frame = 1; frame <= 30; frame++) {
                for (const a of animations) a.currentTime = duration * frame / 30;
                let low = 0, high = 1;
                for (let i = 0; i < 7; i++) {
                    const mid = (low + high) / 2;
                    const x = left + width * (0.5 + sign * (mid - 0.5));
                    const hit = document.elementFromPoint(x, top + height / 2);
                    if (incoming.contains(hit)) high = mid;
                    else if (front.contains(hit)) low = mid;
                    else return false;
                }
                if (Math.abs(edge - high) > 0.13) return false;
                edge = high;
            }
            for (const a of animations) a.finish();
            return visible && edge < 0.02;
        }""", direction), direction
    expect(active).to_have_accessible_name("Finding Font")
    active.tap(trial=True)
    center = active.bounding_box()
    x, y = center["x"] + center["width"] / 2, center["y"] + center["height"] / 2
    session = page.context.new_cdp_session(page)

    def swipe(direction, title):
        for event, dx in [("touchStart", 0), ("touchMove", 30), ("touchMove", 80), ("touchEnd", 80)]:
            points = [] if event == "touchEnd" else [{"x": x + dx * direction, "y": y}]
            session.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})
        expect(active).to_have_accessible_name(title)
        page.locator(".covers").evaluate("el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished))")
        # Wrapping longer article titles must not push Certifications down.
        assert page.locator(".captions").bounding_box()["height"] == caption_height
        expect(page).to_have_url(origin + "/#writing")

    swipe(-1, "TEDx Colombo 2025")
    swipe(1, "Finding Font")
    swipe(1, "Why I gave Expo a second chance")
    swipe(-1, "Finding Font")
    # Reverse direction mid-transition. The caption must stay present and
    # the returning cover must still receive the tap at the centre.
    assert page.locator("#writing").evaluate("""async root => {
        for (const dir of ['next', 'next', 'previous', 'previous']) {
            root.querySelector('.captions .' + dir).click();
            await new Promise(requestAnimationFrame);
            const caption = root.querySelector('article:not([hidden]) .title');
            const active = root.querySelector('.covers [aria-pressed=true]');
            if (!caption || caption.textContent.trim() !== active.getAttribute('aria-label') ||
                getComputedStyle(caption.closest('article')).opacity !== '1') return false;
        }
        await Promise.all(root.getAnimations({subtree:true}).map(a => a.finished));
        return true;
    }""")
    expect(active).to_have_accessible_name("Finding Font")
    active.tap()
    expect(page).to_have_url(origin + "/finding-font/")
    page.close()


def check_certifications(browser, origin):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True,
                            is_mobile=True, reduced_motion="reduce")
    downloads = []
    page.on("request", lambda r: downloads.append(r.url) if "/certifications/" in r.url
            and r.url.endswith(".webp") else None)
    page.goto(origin + "/")
    section = page.get_by_role("region", name="Certifications")
    rows = section.locator(".cert-row")
    section.scroll_into_view_if_needed()
    expect(section.get_by_role("link")).to_have_count(3)
    expect(rows.first).to_contain_text("MEGA Developer")
    expect(rows.first).to_contain_text("Nov 2026")
    assert not downloads
    paper = section.locator(".cert-paper")
    stage = section.locator(".cert-stage")
    expect(paper).to_be_enabled()
    rows.first.press("Enter")
    expect(section.get_by_role("heading")).to_have_text("MEGA Developer")
    image = section.locator(".cert-paper img")
    image.evaluate("i => i.decode()")
    assert downloads == [rows.first.evaluate("row => row.href")]
    # Older cached scripts set the image source without adding preview metadata.
    expect(paper).to_be_enabled()
    stage.evaluate("s => s.removeAttribute('aria-busy')")
    paper.evaluate("p => p.removeAttribute('style')")
    expect(image).to_be_visible()
    assert image.bounding_box()["width"] > 200
    page.keyboard.press("Escape")
    # Hold the second response so the old certificate would still be painted.
    second = rows.nth(1).evaluate("row => row.href")
    pending = []
    page.route(second, lambda route: pending.append(route), times=1)
    with page.expect_request(second):
        rows.nth(1).tap()
    expect(section.get_by_role("heading")).to_have_text("Agentic AI Engineering Bootcamp")
    pager = section.locator(".cert-pager")
    expect(stage).to_have_attribute("aria-busy", "true")
    expect(paper).to_be_disabled()
    expect(image).to_be_hidden()
    assert "data:image/webp" in paper.evaluate("p => getComputedStyle(p, '::before').backgroundImage")
    reserved = paper.bounding_box(), pager.bounding_box()
    pending[0].continue_()
    expect(image).to_be_visible()
    expect(paper).to_be_enabled()
    expect(stage).to_have_attribute("aria-busy", "false")
    expect(image).to_have_css("animation-name", "none")
    assert image.evaluate("i => i.currentSrc") == second
    assert (paper.bounding_box(), pager.bounding_box()) == reserved
    page.keyboard.press("Escape")
    downloads.clear()
    rows.first.press("ArrowRight")
    expect(rows.nth(3)).to_be_focused()
    rows.nth(4).press("Enter")
    expect(section.get_by_role("heading")).to_have_text("React: Creating and Hosting a Full-Stack Site")
    image.evaluate("i => i.decode()")
    assert downloads == [rows.nth(4).evaluate("row => row.href")]
    section.get_by_role("button", name="Magnify certificate").tap()
    zoom = section.get_by_role("button", name="Zoom certificate")
    expect(zoom).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    expect(zoom).to_have_attribute("aria-pressed", "false")
    section.get_by_role("button", name="Previous certificate", exact=True).tap()
    expect(section.get_by_role("heading")).to_have_text("Web Performance Fundamentals v2")
    page.keyboard.press("Escape")
    expect(rows.nth(3)).to_be_focused()
    # A horizontal swipe must page without also following the touched link.
    box = rows.nth(3).bounding_box()
    session = page.context.new_cdp_session(page)
    for action, offset in [("touchStart", 220), ("touchMove", 130), ("touchEnd", 0)]:
        points = [{"x": box["x"] + offset, "y": box["y"] + 32}] if offset else []
        session.send("Input.dispatchTouchEvent", {"type": action, "touchPoints": points})
    expect(rows.nth(6)).to_be_visible()
    expect(section.get_by_role("link")).to_have_count(3)
    # After swiping to page three, advance to the first page again.
    for _ in range((rows.count() + 2) // 3 - 2):
        section.get_by_role("button", name="Next certifications").tap()
    expect(rows.first).to_be_visible()
    page.close()


def check_certificate_loading(browser, origin):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="no-preference")
    page.goto(origin + "/design/")
    section = page.locator("#certifications")
    rows = section.locator(".cert-row")
    paper = section.locator(".cert-paper")
    pager = section.locator(".cert-pager")
    section.evaluate("s => s.scrollIntoView({block: 'center', behavior: 'instant'})")
    page.evaluate("document.fonts.ready")
    held = []
    page.route("**/certifications/*.webp", lambda route: held.append(route))
    with page.expect_request("**/mega-developer.webp"):
        rows.first.click()
    expect(paper).to_be_disabled()
    # Compare document offsets independently of the browser scrolling to the clicked row.
    position = pager.evaluate("p => p.offsetTop")
    preview = paper.evaluate("p => p.style.getPropertyValue('--preview')")
    with page.expect_request("**/agentic-ai.webp"):
        page.keyboard.press("ArrowRight")
    assert preview != paper.evaluate("p => p.style.getPropertyValue('--preview')")
    expect(paper).to_be_disabled()
    held[1].continue_()
    expect(paper).to_be_enabled()
    expect(paper.locator("img")).to_have_css("animation-name", "cert-resolve")
    held[0].abort()
    assert pager.evaluate("p => p.offsetTop") == position
    assert paper.locator("img").evaluate("i => i.currentSrc.endsWith('/agentic-ai.webp')")
    with page.expect_request("**/gsap-3-express.webp"):
        page.keyboard.press("ArrowRight")
    held[2].abort()
    expect(section.locator(".cert-original")).to_be_visible()
    assert pager.evaluate("p => p.offsetTop") == position
    expect(section.locator(".cert-zoom")).to_be_disabled()
    page.close()


def check_design_heading(browser, origin):
    """At the mobile Lighthouse width, swapping fonts must not move the palette."""
    page = browser.new_page(viewport={"width": 412, "height": 823}, reduced_motion="reduce")
    held = []
    page.route("**/ChakraPetch-SemiBold.woff2", lambda route: held.append(route))
    page.goto(origin + "/design/", wait_until="domcontentloaded")
    expect(page.locator("#writing.flow")).to_be_visible()
    palette = page.locator("#palette")
    before = palette.bounding_box()["y"]
    held.pop().continue_()
    page.evaluate("document.fonts.ready")
    assert abs(palette.bounding_box()["y"] - before) < 1
    page.close()


def check_design_system(browser, origin):
    def luminance(value):
        rgb = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        r, g, b = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
        return .2126 * r + .7152 * g + .0722 * b

    page = browser.new_page(viewport={"width": 320, "height": 760}, color_scheme="light",
                            reduced_motion="reduce", permissions=["clipboard-read", "clipboard-write"])
    page.goto(origin + "/design/")
    find = page.locator
    expect(find(".yu-nav")).to_have_css("width", "110px")
    for paper in ("#F8F7F3", "#0E0E0E"):
        expect(find('.swatch:has([data-colour="paper"]) code')).to_have_text(paper)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for role in ("ink", "muted", "selection-text", "interactive-text"):
            value = find(f'.swatch:has([data-colour="{role}"]) code').inner_text()
            low, high = sorted((luminance(paper), luminance(value)))
            assert (high + .05) / (low + .05) >= 4.5, (role, paper, value)
        find(".yu-orb").click()
    find('.swatch button:has([data-colour="accent"])').click()
    expect(find(".guide-note")).to_have_text("Copied var(--accent)")
    assert page.evaluate("navigator.clipboard.readText()") == "var(--accent)"
    # Prove the examples follow the same tokens as the live components.
    for sample in find(".type-line").all():
        role = sample.get_attribute("data-type-role")
        family, weight = sample.evaluate("""row => {
          const style = getComputedStyle(row.querySelector('span'));
          return [style.fontFamily.split(',')[0].replaceAll('"', ''), style.fontWeight];
        }""")
        assert sample.locator("span").inner_text().startswith(family), role
        assert sample.locator("code").inner_text().endswith(weight), role
    controls = find(".captions button, .cert-pager button")
    expect(controls).to_have_count(4)
    for control in controls.all():
        box = control.bounding_box()
        assert min(box["width"], box["height"]) >= 44, control.get_attribute("aria-label")
    page.evaluate("document.documentElement.style.setProperty('--control-size', '51px')")
    for control in controls.all():
        expect(control).to_have_css("width", "51px")
    page.evaluate("document.documentElement.style.removeProperty('--control-size')")
    find(".captions .next").click()
    expect(find('.covers [aria-pressed=true]')).to_have_accessible_name("TEDx Colombo 2025")
    find(".cert-row").first.press("Enter")
    expect(find(".cert-paper")).to_be_visible()
    page.keyboard.press("Escape")
    page.set_viewport_size({"width": 1440, "height": 960})
    check_title_dial(page)
    cover = find(".covers button").first
    expect(cover).to_have_css("transition-duration", "0s")
    page.emulate_media(reduced_motion="no-preference")
    expect(cover).to_have_css("transition-duration", "0.42s")
    page.evaluate("document.documentElement.style.setProperty('--cover-slide', '250ms linear')")
    expect(cover).to_have_css("transition-duration", "0.25s")
    page.evaluate("document.documentElement.style.removeProperty('--cover-slide')")
    page.get_by_role("link", name="Back to home").click()
    expect(page).to_have_url(origin + "/")
    expect(find(".yu-nav")).to_have_css("width", "60px")
    expect(find(".hero")).to_be_in_viewport()
    page.close()

    page = browser.new_page(java_script_enabled=False)
    page.goto(origin + "/design/")
    page.get_by_role("link", name="Back to home").click()
    expect(page).to_have_url(origin + "/")
    page.close()


def check_title_dial(page):
    dial = page.get_by_role("region", name="Career")
    dial.scroll_into_view_if_needed()
    companies = dial.get_by_role("radiogroup", name="Company")
    expect(companies.get_by_role("radio", name="Blott")).to_be_checked()
    expect(dial.get_by_role("heading")).to_have_text("Associate Tech Lead.")
    expect(dial.locator(".role-detail:visible p")).to_have_text("Mar 2025 – Present")
    assert companies.locator("img").evaluate_all("imgs => imgs.every(i => i.naturalWidth > 0)")
    # Keyboard and pointer selection must work even with scripting disabled.
    dial.get_by_role("radio", name=re.compile("Associate Tech Lead")).press("ArrowLeft")
    expect(dial.get_by_role("heading")).to_have_text("Senior Frontend Engineer.")
    expect(dial.locator(".role-detail:visible p")).to_have_text("Nov 2022 – Feb 2025")
    dial.locator(".milestone:visible").first.click()
    expect(dial.get_by_role("heading")).to_have_text("Frontend Engineer.")
    companies.get_by_role("radio", name="Blott").press("ArrowRight")
    expect(dial.get_by_role("heading")).to_have_text("User Interface Engineer.")
    expect(dial.locator(".milestone:visible")).to_have_count(1)
    companies.get_by_role("radio", name="eBEYONDS").check()
    expect(dial.get_by_role("heading")).to_have_text("Web Developer.")
    dial.locator(".milestone:visible").first.click()
    expect(dial.get_by_role("heading")).to_have_text("Associate Web Developer.")
    expect(dial.locator(".role-detail:visible p")).to_have_text("Nov 2016 – Oct 2018")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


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
    back = page.get_by_role("link", name="Back to Writing")
    for route in ["/", "/finding-font/", "/tedx-colombo-2025/"]:
        page.goto(origin + route)
        page.evaluate("document.fonts.ready")
        expect(find("h1")).to_be_visible()
        expect(find("footer a[target='_blank']")).to_have_text(["LinkedIn", "GitHub"])
        if js:
            expect(control).to_have_attribute("aria-pressed", "false")
            expect(control.locator(".yu-mark")).to_have_css("opacity", "1")
            expect(find("header button")).to_have_count(1)
            expect(find("#menu, .return, .yu-tip, .yu-ring")).to_have_count(0)
            expect(find(".yu-nav")).to_have_css("width", "60px" if route == "/" else "110px")
            expect(control).to_have_css("width", "60px")
        else:
            expect(control).to_have_count(0)
        if route == "/":
            expect(back).to_have_count(0)
        else:
            assert back.evaluate("el => el.href") == origin + "/#writing"
            expect(back).to_be_visible()
            if js:
                expect(back).to_have_css("width", "50px")
                assert back.bounding_box()["x"] + 50 == control.bounding_box()["x"]
        for width in (320, 390, 480, 481, 740, 768, 1024, 1440):
            page.set_viewport_size({"width": width, "height": 920})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, width)
            if route == "/":
                gaps = page.evaluate("""() => {
                    const boxes = ['.hero', '#writing', '#certifications', '.career', 'footer.bound']
                        .map(selector => document.querySelector(selector).getBoundingClientRect());
                    return boxes.slice(1).map((box, i) => Math.round(box.top - boxes[i].bottom));
                }""")
                assert gaps == [64 if width <= 740 else 96] * 4, (width, gaps)
        if not js:
            if route == "/":
                expect(find("#writing a.piece:visible")).to_have_count(3)
                expect(find(".motion")).to_be_hidden()
                expect(find("#certifications a:visible")).to_have_count(15)
                expect(find(".cert-pager")).to_be_hidden()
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
        page.get_by_role("region", name="Writing").focus()
        page.keyboard.press("Tab")
        cards = find(".covers button")
        active = find('.covers [aria-pressed="true"]')
        title = find("#writing a.piece:visible .title")
        expect(cards).to_have_count(3)
        expect(find(".flow .position")).to_be_visible()
        expect(active).to_be_focused()
        expect(title).to_have_text("Finding Font")
        page.keyboard.press("ArrowRight")
        expect(active).to_be_focused()
        expect(title).to_have_text("TEDx Colombo 2025")
        find(".captions .previous").click()
        expect(title).to_have_text("Finding Font")
        find(".captions .next").click()
        expect(title).to_have_text("TEDx Colombo 2025")
        side = find('.covers [data-pos="1"]')
        # Use the visible, transformed width of the tilted card.
        bounds = side.bounding_box()
        side.click(position={"x": bounds["width"] * .75, "y": bounds["height"] / 2})
        expect(title).to_have_text("Why I gave Expo a second chance")
        expect(active.locator("img")).to_have_attribute("src", "assets/yu-expo.webp")
        expect(active).to_have_css("transition-duration", "0s")
    expo_url = "https://expo.dev/blog/why-i-gave-expo-a-second-chance"
    # Check the browser's navigation without contacting the external site.
    page.context.route(expo_url, lambda route: route.fulfill(content_type="text/html", body="Expo"))
    with page.expect_popup() as article:
        find("[data-item=expo] a.piece").click()
    expect(article.value).to_have_url(expo_url)
    article.value.close()
    expect(page.get_by_role("dialog")).to_have_count(0)
    if js:
        find(".captions .next").click()
        expect(title).to_have_text("Finding Font")
        active.click()
    else:
        find('[data-item=font] a.piece').click()
    expect(find("h1")).to_contain_text("Finding Font")
    if js:
        expect(find("html")).to_have_attribute("data-theme", "graphite-light")
        control.press("Enter")
        expect(control).to_have_attribute("aria-pressed", "true")
        expect(find("html")).to_have_attribute("data-theme", "graphite-dark")
        expect(page).to_have_url(origin + "/finding-font/")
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
        assert page.evaluate("window.pulses") == [8]
        find("button.shot").first.click()
        expect(find(".zoom:visible img")).to_have_attribute("src", find("button.shot img").first.evaluate("img=>img.src"))
        page.keyboard.press("Escape")
        page.set_viewport_size({"width": 390, "height": 844})
        # The two actions stay independent even when a user holds YU.
        control.click(delay=680)
        expect(control).to_have_attribute("aria-pressed", "true")
        expect(page).to_have_url(origin + "/tedx-colombo-2025/")
        assert page.evaluate("window.pulses") == [8, 8]
        control.press("Space")
        expect(control).to_have_attribute("aria-pressed", "false")
        assert page.evaluate("window.pulses") == [8, 8]
        page.evaluate("Object.defineProperty(navigator, 'vibrate', {value: undefined})")
    back.click()
    expect(page).to_have_url(origin + "/#writing")
    expect(find("#writing")).to_be_in_viewport()
    expect(find("#writing h2")).to_have_count(0)
    if js:
        expect(find(".covers")).to_be_in_viewport()
        button = control.bounding_box()
        assert find(".covers").bounding_box()["y"] >= button["y"] + button["height"]
        expect(control).to_have_attribute("aria-pressed", "false")
        expect(find(".yu-nav")).to_have_css("width", "60px")
        control.click()
        expect(find("body")).to_have_css("background-color", "rgb(14, 14, 14)")
        expect(find('.covers [aria-pressed="true"]')).to_have_accessible_name("TEDx Colombo 2025")
        find(".captions .previous").click()
        find('[data-item=font] a.piece').click()
        back.press("Enter")
        expect(page).to_have_url(origin + "/#writing")
        expect(control).to_have_attribute("aria-pressed", "true")
    check_title_dial(page)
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
            check_menu_load(browser, origin)
            check_cover_startup(browser, origin)
            check_page_transitions(browser, origin)
            check_mobile_return(browser, origin)
            check_colombo_clock(browser, origin)
            check_cover_flow(browser, origin)
            check_certifications(browser, origin)
            check_certificate_loading(browser, origin)
            check_design_heading(browser, origin)
            check_design_system(browser, origin)
            for js in (True, False):
                check(browser, origin, js)
            browser.close()
    finally:
        server.terminate()
        server.wait()
