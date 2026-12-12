"""Run the RC14 fixtures with offline browser contexts and a fresh profile."""
import os
import runpy
from pathlib import Path
from playwright.sync_api import Browser, BrowserType, sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    os.environ.setdefault("CHROMIUM_PATH", pw.chromium.executable_path)

new_page = Browser.new_page
launch = BrowserType.launch

def offline_page(self, **kwargs):
    return new_page(self, **dict(kwargs, offline=True, service_workers="block"))

def isolated_launch(self, **kwargs):
    kwargs["args"] = [*kwargs.get("args", []), "--disable-background-networking",
                      "--host-resolver-rules=MAP * ~NOTFOUND"]
    kwargs["env"] = {k: os.environ[k] for k in ("PATH", "TEMP", "TMP", "SystemRoot",
                     "LOCALAPPDATA", "HOME", "USERPROFILE") if k in os.environ}
    return launch(self, **kwargs)

Browser.new_page = offline_page
BrowserType.launch = isolated_launch
for script in ("test-rc14.py", "test-rc14-desktop.py", "test-rc15.py", "test-rc16.py"):
    runpy.run_path(str(root / "scripts" / script), run_name="__main__")
