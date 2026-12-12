"""Walks through the whole product the way a new customer would. Run against a local server started with SANDBOX=1.

    python3 e2e/journey.py [screenshot folder]
"""
import os, re, secrets, sys
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("BASE", "http://localhost:3040")
INVITE = os.environ.get("INVITE_CODE", "local-preview")
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ".data/shots"
WIDTHS = [320, 375, 768, 1024, 1440]
PAGES = ["/home", "/create", "/motion", "/sound", "/characters", "/characters/new", "/products", "/looks", "/film", "/designs", "/objects", "/worlds", "/copilot", "/marketing", "/workflows", "/agents", "/runs", "/templates", "/projects", "/library", "/billing", "/settings", "/team", "/memory", "/developers"]
PUBLIC = ["/", "/pricing", "/terms", "/privacy"]
os.makedirs(SHOTS, exist_ok=True)
problems: list[str] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    print(("ok   " if ok else "FAIL ") + name + (f": {detail}" if detail and not ok else ""))
    if not ok:
        problems.append(name)


def balance(page) -> int:
    return page.evaluate("fetch('/api/v1/me').then(r => r.json()).then(r => r.data.balance)")


made: list[str] = []


def name_of(path: str) -> str:
    return re.sub(r"-[0-9a-f]{8}-[0-9a-f-]{27}$", "-one", path[1:].replace("/", "-")) or "landing"


def studios(page, shot, settle) -> None:
    """Sound, characters, film, search and the quality check."""
    page.goto(f"{BASE}/sound"); page.get_by_label("What should it say?").fill("Good morning. The kettle is on."); go = page.get_by_role("button", name=re.compile("^Make the voice")); expect(go).to_be_enabled(); settle(); go.click()
    expect(page.get_by_role("button", name=re.compile("^Play Good morning"))).to_be_visible(timeout=60_000); settle(); shot("20-sound")
    page.get_by_role("button", name=re.compile("^Play Good morning")).click(); page.wait_for_timeout(600); check("a sound plays", page.get_by_role("button", name=re.compile("^Pause Good morning")).count() == 1)
    page.get_by_text("Music", exact=True).first.click(); page.get_by_label("Describe the music").fill("Slow hopeful piano"); go = page.get_by_role("button", name=re.compile("^Make the music")); expect(go).to_be_enabled(); settle(); shot("21-music"); go.click()
    expect(page.get_by_role("button", name=re.compile("^Play Slow hopeful"))).to_be_visible(timeout=60_000)

    page.goto(f"{BASE}/characters/new"); page.get_by_label("Name").fill("Meera"); page.get_by_label("How they look").fill("Woman in her sixties, short silver hair, round glasses"); settle()
    page.get_by_role("button", name=re.compile("^Make a portrait")).click(); expect(page.get_by_alt_text("Meera, main picture")).to_be_visible(timeout=60_000); settle(); shot("22-character")
    page.get_by_role("button", name="Save character").click(); page.wait_for_url(re.compile(r"/characters/[0-9a-f-]{36}$")); expect(page.get_by_role("heading", name="Meera", exact=True)).to_be_visible(); made.append(page.url.removeprefix(BASE))
    page.goto(f"{BASE}/characters/new"); page.get_by_label("Name").fill("Dev"); page.get_by_text("Someone who said yes").click(); check("a real person needs consent first", page.get_by_role("button", name="Save character").is_disabled())

    page.goto(BASE + made[0]); page.get_by_role("link", name="Put in a film").click(); page.wait_for_url("**/film?character=**"); page.get_by_label("What is the film about?").fill("Meera opens her pottery studio at dawn and makes one perfect cup"); page.get_by_text("Travel film").click(); page.get_by_text("15 s", exact=True).click(); settle(); shot("23-film-form", True)
    before = balance(page); page.get_by_role("button", name="Plan the film").click(); page.wait_for_url(re.compile(r"/film/[0-9a-f-]{36}$")); made.append(page.url.removeprefix(BASE)); settle(); shot("24-film-plan", True); check("planning a film is free", balance(page) == before)
    draw = page.get_by_role("button", name=re.compile(r"^Draw 3 stills")); expect(draw).to_be_visible(); draw.click(); expect(page.get_by_text("3 of 3")).to_be_visible(timeout=90_000); settle(); shot("25-film-drawn", True)
    record = page.get_by_role("button", name=re.compile(r"^Record \d lines?")); record.click(); expect(record).to_have_count(0); music = page.get_by_role("button", name=re.compile("^Make the music")); expect(music).to_be_enabled(timeout=60_000); music.click()
    page.get_by_role("textbox", name="Spoken line").fill("The first cup of the day."); page.get_by_label("Name", exact=True).click(); again = page.get_by_role("button", name=re.compile(r"^Record \d lines?")); expect(again).to_be_visible(timeout=60_000); again.click()
    cut = page.get_by_role("button", name="Put the film together, free"); expect(cut).to_be_enabled(timeout=90_000); page.wait_for_timeout(9000); cut.click(); expect(page.get_by_text("The film is up to date")).to_be_visible(timeout=120_000); page.wait_for_timeout(1500); shot("26-film-done", True)
    page.get_by_role("button", name=re.compile("^Shot 02")).click(); page.get_by_role("button", name="Move earlier").click(); expect(page.get_by_role("button", name="Put the film together, free")).to_be_enabled(timeout=20_000); check("an edit makes the film out of date", True); settle(); shot("27-film-edited", True)
    with page.expect_download() as got: page.get_by_role("link", name="Download everything").click()
    check("a film downloads as one zip", got.value.suggested_filename.endswith(".zip"), got.value.suggested_filename)

    page.wait_for_timeout(6000); page.goto(f"{BASE}/library"); page.get_by_label("Search your library").fill("find the cup pictures"); page.get_by_role("button", name="Search", exact=True).click(); expect(page.get_by_text(re.compile(r"\d+ found for"))).to_be_visible(); settle(); shot("28-search"); check("search finds the cups", page.get_by_role("button", name=re.compile("^Open 0")).count() > 0)
    page.get_by_role("button", name=re.compile("^Open 01")).click(); page.get_by_role("button", name="Check it").click(); expect(page.get_by_text("Picture quality")).to_be_visible(timeout=30_000); settle(); shot("29-quality"); page.get_by_role("button", name="Close", exact=True).click()


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()
        page.set_default_timeout(30_000)
        page.on("console", lambda m: problems.append(f"console: {m.text[:300]}") if m.type == "error" and "401" not in m.text and "403" not in m.text and "402" not in m.text else None)
        page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
        shot = lambda name, full=False: page.screenshot(path=f"{SHOTS}/{name}.png", full_page=full)
        settle = lambda: page.wait_for_timeout(900)

        page.goto(BASE); page.wait_for_load_state("networkidle"); settle(); shot("01-landing", True)
        page.goto(f"{BASE}/projects"); check("a visitor's own pages ask for a sign-in", "/sign-in?next=" in page.url)
        page.goto(f"{BASE}/create"); page.wait_for_load_state("networkidle"); check("a visitor can open a studio", page.url.endswith("/create"))
        page.get_by_label("Describe it").fill("A visitor's teapot"); page.get_by_role("button", name="Make image").click()
        expect(page.get_by_role("dialog", name="Sign up free to make it")).to_be_visible(); check("making as a visitor asks to sign up", page.get_by_label("Describe it").input_value() == "A visitor's teapot"); page.keyboard.press("Escape")
        page.goto(f"{BASE}/sign-up"); page.wait_for_load_state("networkidle")
        page.get_by_label("Name").fill("Asha Test"); page.get_by_label("Email").fill(f"asha-{secrets.token_hex(4)}@example.test"); page.get_by_label("Password").fill(secrets.token_urlsafe(14))
        page.get_by_label("Invite code").fill("wrong"); page.get_by_role("button", name="Create account").click()
        expect(page.get_by_role("alert").filter(has_text="invite code")).to_be_visible(); check("a wrong invite code is refused", True); shot("02-sign-up")
        page.get_by_label("Invite code").fill(INVITE); page.get_by_role("button", name="Create account").click()
        page.wait_for_url("**/home"); expect(page.get_by_role("heading", name="What are we making, Asha?")).to_be_visible(); page.wait_for_load_state("networkidle"); settle(); shot("03-home-new")
        check("25 free credits on arrival", balance(page) == 25, str(balance(page)))

        page.get_by_role("link", name="Make your first image").click(); page.wait_for_url("**/create")
        page.get_by_label("Describe it").fill("A ceramic cup on a wet stone ledge, early morning light")
        page.get_by_text("4", exact=True).click()
        make = page.get_by_role("button", name="Make 4 images"); expect(make).to_be_enabled(); settle(); shot("04-create"); make.click()
        expect(page.get_by_role("button", name=re.compile(r"^Open 0\d"))).to_have_count(4, timeout=60_000); settle(); shot("05-created")
        check("four images cost four credits", balance(page) == 21, str(balance(page)))

        page.get_by_role("checkbox", name="Compare 01").check(); page.get_by_role("checkbox", name="Compare 03").check(); page.get_by_role("button", name="Compare 01 and 03").click(); settle(); shot("06-compare"); page.get_by_role("button", name="Close").click()
        page.get_by_role("button", name=re.compile(r"^Open 01")).click(); page.get_by_role("button", name="Approve").click(); expect(page.get_by_role("button", name="Approved")).to_be_visible(); settle(); shot("07-viewer")
        with page.expect_download() as got: page.get_by_role("link", name="Download").click()
        check("a file downloads with a sensible name", got.value.suggested_filename.endswith((".png", ".jpg", ".webp")), got.value.suggested_filename)
        page.get_by_role("link", name="Turn into a video").click(); page.wait_for_url("**/create?kind=video**"); check("the viewer closes when you move on", page.get_by_role("dialog").count() == 0)
        expect(page.get_by_alt_text("Reference 1")).to_be_visible(); page.get_by_label("Describe it").fill("Slow push-in, steam rising"); go = page.get_by_role("button", name="Make video"); expect(go).to_be_enabled(timeout=15_000); go.click()
        clip = page.get_by_role("button", name=re.compile(r"^Open \d+, \d+ s")); expect(clip).to_be_visible(timeout=90_000); clip.click(); page.wait_for_timeout(1500); shot("08-video")
        ready = page.evaluate("document.querySelector('dialog video').readyState"); check("the video plays", ready >= 1, str(ready)); page.get_by_role("button", name="Close").click()

        before = balance(page)
        page.goto(f"{BASE}/create"); page.get_by_label("Describe it").fill("something that breaks [fail]"); page.get_by_role("button", name="Make image").click()
        expect(page.get_by_text("Did not work")).to_be_visible(timeout=90_000); settle(); shot("09-failed"); check("a failed job returns its credits", balance(page) == before, f"{before} then {balance(page)}")

        page.goto(f"{BASE}/copilot"); page.get_by_label("What do you need?").fill("Two photos for my tea shop's new menu"); settle(); shot("10-copilot"); page.get_by_role("button", name="Plan it").click()
        page.wait_for_url("**/plans/**"); expect(page.get_by_role("button", name="Approve and make")).to_be_visible(); settle(); shot("11-plan", True); check("planning is free", balance(page) == before)
        page.get_by_role("button", name="Approve and make").click(); expect(page.get_by_role("button", name=re.compile(r"^Open 0\d"))).to_have_count(2, timeout=90_000); settle(); shot("12-plan-done", True)

        page.goto(f"{BASE}/marketing"); page.get_by_label("What are you selling?").fill("Hand-poured soy candles, 40 hour burn, 799 rupees. Free delivery in Mumbai."); settle(); shot("13-marketing"); page.get_by_role("button", name="Plan the campaign").click()
        page.wait_for_url("**/plans/**"); expect(page.get_by_role("heading", name="The words")).to_be_visible(); settle(); shot("14-campaign", True)

        page.goto(f"{BASE}/settings"); page.get_by_role("button", name="Add a brand").click(); page.get_by_label("Name").last.fill("Asha Tea"); page.get_by_label("Colours").fill("#2563EB, #7C3AED"); settle(); shot("15-brand"); page.get_by_role("button", name="Save brand").click(); expect(page.get_by_role("button", name=re.compile("Asha Tea"))).to_be_visible()
        page.goto(f"{BASE}/projects"); page.get_by_role("button", name="New project").click(); page.get_by_label("Name").fill("Winter launch"); page.get_by_role("button", name="Create project").click(); page.wait_for_url("**/projects/*"); expect(page.get_by_text("Nothing in this project yet")).to_be_visible()

        studios(page, shot, settle)

        axe = open(os.path.join(os.path.dirname(__file__), "../node_modules/axe-core/axe.min.js")).read()
        for path in [*PUBLIC, *PAGES, *made]:
            page.goto(BASE + path); page.wait_for_load_state("networkidle"); page.wait_for_timeout(900); shot("page-" + name_of(path), True)
            page.evaluate(axe)
            for v in page.evaluate("axe.run({ exclude: ['nextjs-portal'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then(r => r.violations.map(v => ({ id: v.id, n: v.nodes.length, first: v.nodes[0].html.slice(0, 160), why: v.nodes[0].failureSummary.slice(0, 200) })))"):
                check(f"accessible {path}: {v['id']} x{v['n']}", False, f"{v['first']} | {v['why']}")
        for width in WIDTHS:
            page.set_viewport_size({"width": width, "height": 800})
            for path in [*PUBLIC, *PAGES, *made]:
                page.goto(BASE + path); page.wait_for_load_state("networkidle"); page.wait_for_timeout(150)
                over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
                if over > 0: check(f"fits at {width}: {path}", False, f"{over}px too wide")
                if width == 375: shot("phone-" + name_of(path), True)
        print("\n" + ("All good" if not problems else "\n".join(problems)))
        browser.close()


main()
sys.exit(1 if problems else 0)
