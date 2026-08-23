import re
import threading
import time
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright, Page, expect

import server

BASE_DIR = Path(__file__).resolve().parent.parent
TEST_PORT = 8788
BASE_URL = f"http://127.0.0.1:{TEST_PORT}"


@pytest.fixture(scope="session", autouse=True)
def run_server():
    """Starts the local HTTP server in a background thread for testing."""
    httpd = server.ThreadingHTTPServer(("127.0.0.1", TEST_PORT), server.Handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    time.sleep(0.3)
    yield
    httpd.shutdown()


@pytest.fixture(scope="function")
def page():
    """Launches headless Chromium and yields a clean page."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        page = context.new_page()
        yield page
        browser.close()


def test_page_loads_and_has_elements(page: Page):
    """Test that the page loads with proper title, input, chips, and controls."""
    page.goto(BASE_URL)
    expect(page).to_have_title("words → numbers")

    # Card & Input exist
    card = page.locator("#card")
    expect(card).to_be_visible()

    input_box = page.locator("#q")
    expect(input_box).to_be_visible()

    # Theme and Mute controls exist
    theme_btn = page.locator("#theme-toggle")
    expect(theme_btn).to_be_visible()

    mute_btn = page.locator("#mute")
    expect(mute_btn).to_be_visible()

    # Example chips exist
    chips = page.locator(".chip")
    assert chips.count() >= 5


def test_words_to_number_conversion(page: Page):
    """Test typing words converts accurately to numbers."""
    page.goto(BASE_URL)
    input_box = page.locator("#q")
    result = page.locator("#result")

    # Initial state
    expect(result).to_have_text("waiting for words…")

    # 1. twentyfour -> 24
    input_box.fill("twentyfour")
    expect(result).to_have_text("24")
    expect(result).to_have_class(re.compile(r"\bnum\b"))

    # 2. negative one million -> -1,000,000
    input_box.fill("negative one million")
    expect(result).to_have_text("-1,000,000")

    # 3. one trillion -> 1,000,000,000,000
    input_box.fill("one trillion")
    expect(result).to_have_text("1,000,000,000,000")


def test_chip_buttons_fill_input(page: Page):
    """Test clicking chip buttons auto-fills the input and parses."""
    page.goto(BASE_URL)
    chip = page.locator(".chip", has_text="twelve thousand three hundred forty-five")
    chip.click()

    input_box = page.locator("#q")
    expect(input_box).to_have_value("twelve thousand three hundred forty-five")

    result = page.locator("#result")
    expect(result).to_have_text("12,345")


def test_invalid_input_shows_error(page: Page):
    """Test invalid input shows formatted error message."""
    page.goto(BASE_URL)
    input_box = page.locator("#q")
    input_box.fill("forty banana")

    result = page.locator("#result")
    expect(result).to_have_class(re.compile(r"\berr\b"))
    expect(result).to_contain_text("banana")


def test_light_dark_mode_toggle(page: Page):
    """Test toggling between light and dark mode updates DOM attribute and localStorage."""
    page.goto(BASE_URL)
    html = page.locator("html")
    theme_btn = page.locator("#theme-toggle")

    # Detect initial theme
    initial_theme = html.get_attribute("data-theme")
    assert initial_theme in ("light", "dark")
    expected_next = "dark" if initial_theme == "light" else "light"

    # Click to toggle theme
    theme_btn.click()
    expect(html).to_have_attribute("data-theme", expected_next)
    stored_theme = page.evaluate("() => localStorage.getItem('theme')")
    assert stored_theme == expected_next

    # Click to toggle back
    theme_btn.click()
    expect(html).to_have_attribute("data-theme", initial_theme)
    stored_theme = page.evaluate("() => localStorage.getItem('theme')")
    assert stored_theme == initial_theme


def test_sound_mute_toggle(page: Page):
    """Test toggling sound updates mute button and localStorage."""
    page.goto(BASE_URL)
    mute_btn = page.locator("#mute")

    # Default is sound on
    expect(mute_btn).to_have_text("🔊 sound on")

    # Click to toggle sound off
    mute_btn.click()
    expect(mute_btn).to_have_text("🔇 sound off")

    stored_mute = page.evaluate("() => localStorage.getItem('muted')")
    assert stored_mute == "1"

    # Click to toggle sound back on
    mute_btn.click()
    expect(mute_btn).to_have_text("🔊 sound on")

    stored_mute = page.evaluate("() => localStorage.getItem('muted')")
    assert stored_mute == "0"


def test_mobile_viewport_responsiveness(page: Page):
    """Test responsive font-fitting on a small mobile viewport."""
    page.set_viewport_size({"width": 375, "height": 667})
    page.goto(BASE_URL)

    input_box = page.locator("#q")
    input_box.fill("one hundred trillion")

    result = page.locator("#result")
    expect(result).to_have_text("100,000,000,000,000")
    expect(result).to_be_visible()


def test_static_assets_and_api(page: Page):
    """Test server static assets (CSS, JS) and JSON API response."""
    # Test CSS response
    css_res = page.request.get(f"{BASE_URL}/style.css")
    assert css_res.status == 200
    assert "text/css" in css_res.headers.get("content-type", "")

    # Test JS response
    js_res = page.request.get(f"{BASE_URL}/app.js")
    assert js_res.status == 200
    assert "javascript" in js_res.headers.get("content-type", "")

    # Test API response
    api_res = page.request.get(f"{BASE_URL}/api/parse?q=twentyfour")
    assert api_res.status == 200
    data = api_res.json()
    assert data["ok"] is True
    assert data["value"] == 24
    assert data["display"] == "24"
