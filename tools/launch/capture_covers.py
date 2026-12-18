import subprocess, time, sys, urllib.request, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(r"C:\Users\hmmm\once-upon-a-brawl")
OUT = ROOT / "launch"
OUT.mkdir(parents=True, exist_ok=True)
CHK = Path(r"C:\Users\hmmm\.gemini\antigravity-cli\brain\22397ac7-aad5-4d48-9c1f-ef80ba28a709\scratch\inspect_raw")
CHK.mkdir(parents=True, exist_ok=True)

proc = subprocess.Popen(
    ["node", "node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5181", "--strictPort", "--bypass-lock"],
    cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
)
try:
    ready = False
    for _ in range(60):
        if proc.poll() is not None:
            print("VITE EXITED:", proc.stdout.read())
            sys.exit(1)
        time.sleep(0.5)
        try:
            urllib.request.urlopen("http://127.0.0.1:5181/", timeout=1)
            ready = True
            break
        except Exception:
            pass
    if not ready:
        print("VITE TIMEOUT")
        sys.exit(1)

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"]
        )
        context = browser.new_context(viewport={"width": 1920, "height": 1080})

        page = context.new_page()
        page.on("pageerror", lambda e: print("PAGEERR:", e))
        page.goto("http://127.0.0.1:5181/dev/cover.html?scene=viltrumite_1", wait_until="domcontentloaded")
        page.wait_for_function("() => !document.getElementById('loading') && window.cover", timeout=120000)
        page.wait_for_timeout(300)

        mapping = [
            ("viltrumite_1", "cover_viltrumite_nonai_1_clean.png"),
            ("viltrumite_2", "cover_viltrumite_nonai_2_clean.png"),
            ("blazing_1", "cover_blazing_nonai_1_clean.png"),
            ("blazing_2", "cover_blazing_nonai_2_clean.png"),
            ("kof02_1", "cover_kof02_nonai_1_clean.png"),
            ("kof02_2", "cover_kof02_nonai_2_clean.png"),
            ("sf_1", "cover_sf_nonai_1_clean.png"),
            ("sf_2", "cover_sf_nonai_2_clean.png"),
        ]
        for sid, fname in mapping:
            data_url = page.evaluate(f"() => {{ window.cover.show('{sid}'); return window.cover.grab(); }}")
            raw = base64.b64decode(data_url.split(",", 1)[1])
            (OUT / fname).write_bytes(raw)
            print("CAPTURED:", fname, len(raw), flush=True)
        page.close()
        browser.close()
finally:
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except Exception:
        proc.kill()
