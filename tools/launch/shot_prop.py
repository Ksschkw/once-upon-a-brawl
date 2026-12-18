"""python tools/launch/shot_prop.py <name> <out_prefix> [angles...]  ->  <out_prefix>_<angle>.png"""
import subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
name, prefix, angles = sys.argv[1], sys.argv[2], sys.argv[3:] or ["front", "side", "iso"]
PORT = 5187
proc = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort", "--bypass-lock"], cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
try:
    for _ in range(80):
        time.sleep(0.5)
        try: urllib.request.urlopen(f"http://127.0.0.1:{PORT}/", timeout=1); break
        except Exception: pass
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
        for a in angles:
            page = b.new_page(viewport={"width": 640, "height": 640})
            page.on("pageerror", lambda e: print("PAGEERR", e))
            page.goto(f"http://127.0.0.1:{PORT}/dev/prop.html?angle={a}#{name}", wait_until="domcontentloaded")
            page.wait_for_function("() => window.propReady", timeout=120000)
            page.wait_for_timeout(600)
            page.screenshot(path=f"{prefix}_{a}.png")
            if a == angles[0]: print(page.inner_text("#bar").splitlines()[-1])
            page.close()
        b.close()
finally:
    proc.terminate()
