"""Responsive regressions. Run against a disposable local database with the app running."""
import os
from playwright.sync_api import sync_playwright

base = os.environ.get("AFCAT_TEST_URL", "http://127.0.0.1:5173")
widths = [320, 360, 390, 431, 500, 600, 681, 730, 768, 840, 850, 851, 860, 950,
          960, 961, 1024, 1100, 1150, 1280, 1440, 1920, 2200]
font_sizes = [100, 125, 150, 200]
routes = [
    "dashboard", "practice", "curriculum", "defence", "examstyle", "mocks", "papers",
    "affairs", "revision", "profile", "analytics", "mentor", "challenge", "bookmarks",
    "mistakes", "curriculum/num/Time%20and%20Work", "curriculum/rea/Figure%20Series", "admin"
]

# A table or a diagram may scroll inside its region. The document, labels and
# buttons should fit. A text zoom can change the header even at the same width.
measure = """async () => {
  await new Promise(resolve => requestAnimationFrame(resolve));
  const failures = [];
  const nav = document.querySelector('.sections');
  const bounds = e => e.getBoundingClientRect();
  const controls = document.querySelectorAll('button, h1, strong, .form-grid label, .section-title');
  if (nav?.clientWidth) {
    const brand = document.querySelector('.location .brand');
    const action = [...document.querySelector('.top-actions').children].find(n => n.clientWidth);
    if (bounds(brand).right > bounds(nav).left + 1 || bounds(nav).right > bounds(action).left + 1)
      failures.push('navigation overlaps');
  }
  const tools = [...document.querySelectorAll('.attempt-controls > *')];
  for (const [i, el] of tools.entries()) {
    const a = bounds(el);
    if (el.scrollWidth > el.clientWidth + 1) failures.push('session content overflows ' + el.className);
    for (const other of tools.slice(i + 1)) {
      const b = bounds(other);
      if (Math.min(a.right,b.right) > Math.max(a.left,b.left)+1 &&
          Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top)+1)
        failures.push(el.className + ' overlaps ' + other.className);
    }
  }
  if (document.documentElement.scrollWidth > innerWidth + 1)
    failures.push('page exceeds viewport by ' + (document.documentElement.scrollWidth - innerWidth));
  for (const n of controls) {
    if (n.clientWidth && n.scrollWidth > n.clientWidth + 3 && !n.closest('.sr-only'))
      failures.push(n.tagName + ' ' + n.className + ' ' + n.innerText.slice(0, 24));
  }
  return failures;
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("AFCAT_BROWSER"))
    page = browser.new_page(viewport={"width": 1366, "height": 860})
    page.set_default_timeout(15_000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    page.locator("main h1").first.wait_for()
    page.evaluate("document.fonts.ready")

    def go(route):
        page.evaluate("route => location.hash = '/' + route", route)
        page.wait_for_function("route => location.hash === '#/' + route", arg=route)
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        page.locator("main h1").first.wait_for()

    def inspect(name):
        for size in font_sizes:
            page.evaluate("n => document.documentElement.style.fontSize = n + '%'", size)
            for width in widths:
                page.set_viewport_size({"width": width, "height": 860})
                problems = page.evaluate(measure)
                if problems:
                    errors.append((name, size, width, problems))
        page.evaluate("document.documentElement.style.fontSize = ''")
        page.set_viewport_size({"width": 1366, "height": 860})

    # Include the longer resume action, active timer, full palette and scored review.
    go("mocks")
    page.get_by_role("button", name="Start full mock").click()
    page.get_by_role("button", name="Save and exit").click()
    page.get_by_role("button", name="Resume session").wait_for()
    for route in routes:
        go(route)
        inspect(route)
    go("dashboard")
    page.get_by_role("button", name="Resume session").click()
    page.get_by_role("button", name="Save and next").wait_for()
    inspect("attempt")
    page.get_by_role("button", name="Submit session").click()
    page.get_by_role("button", name="Confirm submission").click()
    page.get_by_role("heading", name="Session results").wait_for()
    inspect("results")
    browser.close()
    assert not errors, errors[:12]
    print(f"Checked {len(routes)+2} views at {len(widths)} widths and {len(font_sizes)} root text sizes.")
