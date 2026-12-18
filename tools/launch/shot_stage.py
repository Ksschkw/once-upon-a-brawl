"""Screenshot a stage in the training room: python tools/launch/shot_stage.py <stage> <out.png> [wait_ms]"""
import subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
stage, out = sys.argv[1], sys.argv[2]
import os
extra = os.environ.get("EXTRA", "")
wait = int(sys.argv[3]) if len(sys.argv) > 3 else 9000
PORT = 5188
proc = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort", "--bypass-lock"], cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
try:
    for _ in range(80):
        time.sleep(0.5)
        try: urllib.request.urlopen(f"http://127.0.0.1:{PORT}/", timeout=1); break
        except Exception: pass
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
        page = b.new_page(viewport={"width": 1280, "height": 720})
        page.on("pageerror", lambda e: print("PAGEERR", e))
        page.on("console", lambda m: print("CONSOLE", m.text[:2600]) if m.type == "error" else None)
        page.goto(f"http://127.0.0.1:{PORT}/dev/training.html?stage={stage}{extra}", wait_until="domcontentloaded")
        page.wait_for_timeout(wait)
        page.screenshot(path=out)
        b.close()
finally:
    proc.terminate()
