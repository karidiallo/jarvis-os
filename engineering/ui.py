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
for script in ("test-rc14.py", "test-rc14-desktop.py", "test-rc15.py", "test-rc16.py", "test-rc20.py"):
    try:
        runpy.run_path(str(root / "scripts" / script), run_name="__main__")
    except Exception as exc:
        # Keep the failing fixture and line visible without publishing any page data.
        import traceback
        for frame in reversed(traceback.extract_tb(exc.__traceback__)):
            if Path(frame.filename).name == script:
                print(f"::error file=scripts/{script},line={frame.lineno}::{type(exc).__name__} in {script}")
                break
        raise
