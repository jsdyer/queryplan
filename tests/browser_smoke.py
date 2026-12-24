"""Exercise Query Plan Lab at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/mysql-explain-index-comparison/")
                page.locator("#results").wait_for(state="visible")
                assert "50,000" in page.locator("#worked-example").inner_text()
                assert page.locator("#diff tr").count() == 2
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator("#results").wait_for(state="visible")
                page.locator("#sample").click()
                assert page.locator("#results").is_visible()
                assert "Illustrative example" in page.locator("#status").inner_text()
                assert page.locator("#diff tr").count() == 2
                assert "50,000" in page.locator("#inspector").inner_text()
                page.locator("#show-after").click()
                assert "1,000" in page.locator("#inspector").inner_text()
                with page.expect_download() as download:
                    page.locator("#export-csv").click()
                assert download.value.suggested_filename == "query-plan-comparison.csv"
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.locator("#compare-plans").click()
                assert page.locator("#comparison").evaluate("el=>el===document.activeElement")
                page.locator("#diff tr").last.locator("button").first.click()
                assert "customer_id" in page.locator("#inspector").inner_text()
                page.locator("#inspector .switch").click()
                assert "customer_status" in page.locator("#inspector").inner_text()
                page.locator("#inspector .secondary").click()
                assert page.locator("#tree .node[aria-pressed=true]").evaluate("el=>el===document.activeElement")
                page.locator("#show-before").click()
                assert "customer_id" in page.locator("#inspector").inner_text()
                page.locator("#clear").click()
                assert page.locator("#inspect-plan").is_hidden()
                assert page.locator("#inspector").inner_text() == ""
                assert page.locator("#before").input_value() == ""
                assert page.locator("#results").is_hidden()
                page.locator("#before").fill('{"query_block":{"table":{"table_name":"<img src=x onerror=alert(1)>","access_type":"ALL","rows":1}}}')
                page.locator("#analyze").click()
                assert page.locator("img").count() == 0
                assert page.locator("#compare-plans").is_hidden()
                assert page.locator("#inspect-plan").inner_text() == "Inspect results"
                assert "<img src=x" in page.locator("#inspector").inner_text()
                page.locator("#before").fill('not JSON')
                page.locator("#analyze").click()
                assert "not valid JSON" in page.locator("#status").inner_text()
                assert page.locator("#results").is_hidden()
                page.locator("#before").fill('{"query_block":{"nested_loop":[{"table":{"table_name":"dup","rows":100}},{"table":{"table_name":"dup","rows":22}}]}}')
                page.locator("#after").fill('{"query_block":{"table":{"table_name":"dup","rows":50}}}')
                page.locator("#analyze").click()
                assert page.locator("#diff tr").nth(1).locator("button").count() == 1
                page.locator("#diff tr").nth(1).locator("button").click()
                assert page.locator("#inspector .switch").count() == 0
                assert "dup #2" in page.locator("#inspector").inner_text()
                for w in (320, 1280):
                    page.set_viewport_size(dict(width=w,height=900))
                    page.goto("about:blank")
                    page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/?bc=2&paid=3#shop")
                    page.wait_for_selector('#shop')
                    assert page.inner_text('#before-total') == '62,000'
                    assert page.inner_text('#after-total') == '4,000'
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    page.locator('#shop-picks button').last.press('Enter')
                    assert page.inner_text('#before-total')==page.inner_text('#after-total')=='650,000'
                    page.locator('#shop-paid').press('ArrowLeft')
                    assert page.inner_text('#after-total')=='600,000'
                    page.locator('#before').fill('Do not overwrite this')
                    with page.expect_popup() as window:
                        page.click('#shop-inspect')
                    inspector=window.value
                    inspector.wait_for_selector('#diff tr')
                    assert '11' in inspector.locator('#diff tr').nth(1).inner_text()
                    assert 'Shop simulation' in inspector.inner_text('#status')
                    assert page.input_value('#before')=='Do not overwrite this'
                    inspector.close()
                    assert page.locator('#shop-link').get_attribute('href')=='?bc=100&paid=11#shop'
                    with page.expect_popup() as link:
                        page.click('#shop-link')
                    link.value.wait_for_selector('#shop')
                    assert link.value.inner_text('#after-total')=='600,000'
                    assert page.input_value('#before')=='Do not overwrite this'
                    link.value.close()
                assert not errors, errors
                browser.close()
            print("Browser checks passed: comparison, export, clear, safe text, error state and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
