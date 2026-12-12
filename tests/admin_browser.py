"""Run editor journeys against a disposable local server and database."""
import os
import secrets
import socket
import subprocess
import time
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

with socket.socket() as listener:
    listener.bind(("127.0.0.1", 0))
    port = listener.getsockname()[1]
base = f"http://127.0.0.1:{port}"
password = secrets.token_urlsafe(24)
env = dict(os.environ, AFCAT_DB=":memory:", HOST="127.0.0.1", PORT=str(port),
           APP_ORIGIN=base, AFCAT_ADMIN_PASSWORD=password, OPENAI_API_KEY="")
server = subprocess.Popen(["node", "server/index.mjs"], env=env)
try:
    for _ in range(200):
        if server.poll() is not None:
            raise RuntimeError("Fixture server exited")
        try:
            if urlopen(base + "/healthz", timeout=1).status == 200:
                break
        except OSError:
            time.sleep(0.15)
    else:
        raise TimeoutError("Timed out waiting for the fixture server")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("AFCAT_BROWSER"))
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        page.set_default_timeout(10_000)
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(base + "/#admin")
        expect(page.get_by_text("Editorial access required")).to_be_visible()
        page.get_by_text("Open profile", exact=True).click()
        page.get_by_role("button", name="Sign in", exact=True).first.click()
        page.get_by_label("Email address").fill("admin@afcat.local")
        page.get_by_label("Password", exact=True).fill(password)
        page.get_by_role("button", name="Sign in", exact=True).last.click()
        expect(page.get_by_role("button", name="Sign out")).to_be_visible()
        page.get_by_role("link", name="Admin Panel").click()
        page.get_by_role("button", name="Add question").click()
        page.get_by_label("Question text").fill("Editorial browser test. Which number is twice seven?")
        page.get_by_label("Subject", exact=True).select_option("num")
        page.get_by_label("Topic", exact=True).select_option("Number System and Number Series")
        for i, value in enumerate(["7", "12", "14", "21"]):
            page.get_by_label("Option " + "ABCD"[i], exact=True).fill(value)
        page.get_by_label("Correct option").select_option("2")
        page.get_by_label("Worked explanation").fill("Twice seven is seven plus seven, which equals fourteen.")
        page.get_by_label("Source or bibliographic reference").fill("Arithmetic test fixture")
        page.get_by_role("button", name="Save draft").click()
        expect(page.get_by_text("draft · v1")).to_be_visible()
        page.get_by_text("Inspect answer and sources").click()
        expect(page.locator(".inspect-question li").nth(2)).to_contain_text("14 Key")
        expect(page.locator(".inspect-question")).to_contain_text("seven plus seven")
        for state in ["validated", "review", "verified", "published"]:
            page.get_by_role("button", name="Select page").click()
            move = page.get_by_role("button", name="Move to " + state, exact=True)
            if state == "verified":
                expect(move).to_be_disabled()
                page.get_by_label("Review rationale", exact=False).fill("Checked the test fixture by addition.")
            move.click()
            expect(page.get_by_text("Page 1 · 0 matches")).to_be_visible()
            page.get_by_label("Workflow state").select_option(state)
            page.get_by_label("Search questions").fill("Editorial browser test")
            expect(page.get_by_text(state + " · v1", exact=True).first).to_be_visible()
        page.get_by_role("button", name="Import & generate").click()
        page.get_by_label("Draft objective").select_option("Analogies")
        page.get_by_label("Draft count").fill("4")
        page.get_by_role("button", name="Generate drafts").click()
        expect(page.get_by_text("Page 1 · 4 matches")).to_be_visible()
        page.get_by_text("Inspect answer and sources").first.click()
        expect(page.locator(".inspect-question").first.get_by_text("Key")).to_be_visible()
        expect(page.locator(".inspect-question").first.get_by_role("link", name="Reference 1")).to_be_visible()
        assert not errors, errors
        browser.close()
        print("Editor creation, key review, verification, publication and draft generation passed.")
finally:
    server.terminate()
    server.wait(timeout=10)
