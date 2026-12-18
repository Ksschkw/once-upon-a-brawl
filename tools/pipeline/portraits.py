"""Renders the menu, book and loading pictures from the 3D fighters: dev/portraits.html, one browser, saved as WebP in public/art/.
Needs a dev server: node node_modules/vite/bin/vite.js --port 5191 --strictPort --bypass-lock

  python tools/pipeline/portraits.py sheet KIND out.jpg      a contact sheet to look at: line | shadows | versus | plate:stand ...
  python tools/pipeline/portraits.py chapters                the cast collage for the book's cast page, in stained glass, whoever is locked in black
  python tools/pipeline/portraits.py make [kind ...]         line shadows strip versus plate loading   (all, if none named)
  python tools/pipeline/portraits.py make line --only snowwhite
"""
import base64, io, json, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

URL = "http://localhost:5191/dev/portraits.html"
OUT = Path(__file__).resolve().parents[2] / "public" / "art"


def save(data_url, path):
    path = OUT / path
    path.parent.mkdir(parents=True, exist_ok=True)
    data = base64.b64decode(data_url.split(",", 1)[1])
    path.write_bytes(data)
    im = Image.open(io.BytesIO(data))
    if im.format != "WEBP" and path.suffix == ".webp":          # a browser that cannot write WebP hands back PNG: convert it
        im.save(path, "WEBP", quality=86, method=6)
    print("wrote", path.relative_to(OUT.parent.parent), f"{path.stat().st_size // 1024} kB", flush=True)


def sound(data_url, name):
    """A lost graphics context comes back blank without an error: catch it here."""
    im = Image.open(io.BytesIO(base64.b64decode(data_url.split(",", 1)[1]))).convert("RGBA")
    box = im.getchannel("A").getbbox()
    if not box:
        raise SystemExit(f"{name} came back empty")
    return data_url


def chapters(locked=("wolf",)):
    """The cover studio's cast collage (cover 20) printed in glass, with the locked ones as black shapes."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl"])
        page = browser.new_page(viewport={"width": 1000, "height": 700})
        page.set_default_timeout(900000)
        page.on("pageerror", lambda e: print("PAGEERR:", e, flush=True))
        page.goto("http://localhost:5191/dev/covers.html", wait_until="domcontentloaded")
        page.wait_for_function("() => window.studio")
        page.evaluate("l => studio.black(l)", list(locked))
        data = page.evaluate("() => studio.cover('20_blank_page', 1.5, 2 / 3, 'glass')")
        im = Image.open(io.BytesIO(base64.b64decode(data.split(",", 1)[1]))).convert("RGB")
        out = OUT / "chapters.webp"
        im.save(out, "WEBP", quality=84, method=6)
        print("wrote", out, im.size, f"{out.stat().st_size // 1024} kB")
        browser.close()


def main():
    mode, args = sys.argv[1], sys.argv[2:]
    if mode == "chapters":
        return chapters()
    only = None
    if "--only" in args:
        i = args.index("--only"); only = args[i + 1].split(","); del args[i:i + 2]
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl"])
        page = browser.new_page(viewport={"width": 1000, "height": 700})
        page.set_default_timeout(900000)
        page.on("pageerror", lambda e: print("PAGEERR:", e, flush=True))
        page.on("console", lambda m: print(m.type.upper(), m.text[:300], flush=True) if m.type in ("error",) else None)
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_function("window.portraits")
        ids = page.evaluate("window.portraits.ids")
        if only: ids = [i for i in ids if i in only]
        call = lambda js, *a: page.evaluate(js, list(a))
        try:
            if mode == "sheet":
                kind, out = args
                data = page.evaluate("k => window.portraits.sheet(k)", kind)
                Path(out).write_bytes(base64.b64decode(data.split(",", 1)[1]))
                print("wrote", out)
            else:
                kinds = args or ["line", "shadows", "strip", "versus", "plate", "loading"]
                for kind in kinds:
                    if kind == "loading":
                        save(sound(page.evaluate("() => window.portraits.loading()"), "loading"), "loading.webp"); continue
                    for who in ids:
                        if kind == "line":
                            r = page.evaluate("w => window.portraits.line(w)", who)
                            save(sound(r["colour"], who), f"line/{who}.webp"); save(r["dark"], f"line/{who}_dark.webp")
                        elif kind == "shadows":
                            r = page.evaluate("w => window.portraits.shadows(w)", who)
                            save(sound(r["colour"], who), f"shadow/{who}.webp"); save(r["dark"], f"shadow/{who}_dark.webp")
                        elif kind == "strip":
                            r = page.evaluate("w => window.portraits.strip(w)", who)
                            save(sound(r["strip"], who), f"strip/{who}.webp")
                        elif kind == "versus":
                            r = page.evaluate("w => window.portraits.versus(w)", who)
                            save(sound(r["colour"], who), f"vs/{who}.webp")
                        elif kind == "plate":
                            for pose in page.evaluate("window.portraits.kinds"):
                                r = page.evaluate("([w, k]) => window.portraits.plate(w, k)", [who, pose])
                                save(sound(r["colour"], who), f"book/{who}_{pose}.webp")
        finally:
            browser.close()


main()
