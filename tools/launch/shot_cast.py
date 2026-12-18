"""Screenshot the cast viewer: python tools/launch/shot_cast.py <who> <clip> <out.png>"""
import subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
who, clip, out = sys.argv[1], sys.argv[2], sys.argv[3]
PORT = 5185
proc = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort", "--bypass-lock"],
                        cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
try:
    for _ in range(80):
        time.sleep(0.5)
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{PORT}/", timeout=1); break
        except Exception:
            pass
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
        page = b.new_page(viewport={"width": 1280, "height": 720})
        page.on("pageerror", lambda e: print("PAGEERR", e))
        page.on("console", lambda m: print("CONSOLE", m.text) if m.type in ("error", "warning") else None)
        page.goto(f"http://127.0.0.1:{PORT}/dev/cast.html#{who}/{clip}", wait_until="domcontentloaded")
        page.wait_for_function("() => window.castViewer && document.getElementById('loading').style.display === 'none'", timeout=180000)
        page.wait_for_timeout(2500)
        page.screenshot(path=out)
        print("names", len(page.evaluate("() => window.castViewer.names()")))
        b.close()
finally:
    proc.terminate()
