"""Contact sheets of every fighter's poses, to pick cover frames by eye.
python tools/launch/pose_lab.py <fighter> [clip-prefix ...]   ->  assets/work/posesheets/<fighter>_<n>.png"""
import base64, io, subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/work/posesheets"
OUT.mkdir(parents=True, exist_ok=True)
who = sys.argv[1]
want = sys.argv[2:] or ["5H", "5S", "6S", "4S", "2S", "236S", "63214S", "jH", "jL", "5L", "super", "taunt", "win", "intro", "throw"]
PORT = 5183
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
        page = b.new_page(viewport={"width": 480, "height": 560})
        page.on("pageerror", lambda e: print("PAGEERR", e))
        page.goto(f"http://127.0.0.1:{PORT}/dev/cover.html?scene=viltrumite_1", wait_until="domcontentloaded")
        page.wait_for_function("() => !document.getElementById('loading') && window.cover", timeout=180000)
        clips = page.evaluate("() => window.cover.clipsOf()")[who]
        picks = []
        for name, frames in clips:
            base = name.split("~")[0]
            if base in want and frames > 3:
                for f in (0.3, 0.5, 0.7):
                    picks.append((name, int(frames * f)))
        print(len(picks), "poses", flush=True)
        cells = []
        for name, fr in picks:
            page.evaluate(f"() => window.cover.lab('{who}', {name!r}, {fr})")
            data = page.evaluate("() => document.querySelector('canvas').toDataURL('image/png')")
            im = Image.open(io.BytesIO(base64.b64decode(data.split(',', 1)[1]))).convert("RGBA")
            bg = Image.new("RGBA", im.size, (138, 143, 153, 255)); bg.alpha_composite(im)
            d = ImageDraw.Draw(bg); d.rectangle((0, 0, 479, 22), fill=(0, 0, 0, 200)); d.text((4, 5), f"{name} @{fr}", fill="white")
            cells.append(bg.convert("RGB").resize((240, 280)))
        per = 20
        for n in range(0, len(cells), per):
            sheet = Image.new("RGB", (240 * 5, 280 * 4), "black")
            for i, c in enumerate(cells[n:n + per]):
                sheet.paste(c, ((i % 5) * 240, (i // 5) * 280))
            sheet.save(OUT / f"{who}_{n // per}.png"); print("saved", f"{who}_{n // per}.png", flush=True)
        b.close()
finally:
    proc.terminate()
