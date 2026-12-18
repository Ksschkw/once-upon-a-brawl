"""Drives dev/covers.html (cover studio 2). Needs a dev server: node node_modules/vite/bin/vite.js --port 5191 --strictPort --bypass-lock

  python tools/launch/covers2.py sheet cells.json out.jpg     pose contact sheet
  python tools/launch/covers2.py covers out_dir [id ...]      raw covers as PNG
  python tools/launch/covers2.py preview out_dir [id ...]     the same, half size
  python tools/launch/covers2.py both out_dir [id ...]        raw/ and titled/ together
  python tools/launch/covers2.py draft out_dir [id[@look] ...]     quick titled pictures
  python tools/launch/covers2.py looks out_dir [id ...]       raw/ and titled/ of each cover in every other finish; skips what is there
  python tools/launch/covers2.py relooks out_dir id ...       the same, made again
  python tools/launch/covers2.py titles raw_dir out_dir [id ...]   the same covers with their titles
"""
import base64, io, json, sys, time
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:5191/dev/covers.html"


def save(data_url, path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    data = base64.b64decode(data_url.split(",", 1)[1])
    if Path(path).suffix == ".jpg" and data[:4] == b"\x89PNG":
        Image.open(io.BytesIO(data)).convert("RGB").save(path, quality=94, subsampling=0)
    else:
        Path(path).write_bytes(data)
    print("wrote", path, flush=True)


def sound(data_url):
    """A lost canvas or graphics context comes back black or see-through without an error: catch it here."""
    im = Image.open(io.BytesIO(base64.b64decode(data_url.split(",", 1)[1])))
    small = im.convert("RGBA").resize((96, 54))
    if small.getextrema()[3][0] < 250 or len(small.convert("RGB").getcolors(6000) or range(99)) < 12:
        raise SystemExit("the picture came back blank")
    return data_url


def lettered(raw, titled):
    """The title must really be there: both lines of it, not just the small one."""
    a, b = (Image.open(io.BytesIO(base64.b64decode(u.split(",", 1)[1]))).convert("RGB") for u in (raw, titled))
    box = ImageChops.difference(a, b).getbbox()
    if not box or box[3] - box[1] < 190:
        raise SystemExit("the title is missing")
    return titled


def main():
    mode, args = sys.argv[1], sys.argv[2:]
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl"])
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(600000)
        page.on("pageerror", lambda e: print("PAGEERR:", e, flush=True))
        page.on("console", lambda m: print(m.type.upper(), m.text[:400], flush=True) if m.type in ("error", "warning") else None)

        def fresh():                                             # a new page lets go of the last cast and its canvases
            nonlocal page
            page.goto("about:blank")
            page.goto(URL, wait_until="domcontentloaded")
            page.wait_for_function("() => window.studio")

        fresh()
        if mode == "sheet":
            cells = json.loads(Path(args[0]).read_text())
            t = time.time()
            save(page.evaluate("(c) => studio.sheet(c)", cells), args[1])
            print(f"{time.time() - t:.1f}s")
        elif mode == "preview":                                  # half size, quick, for staging
            for cid in args[1:] or page.evaluate("() => studio.ids"):
                save(page.evaluate("(id) => studio.cover(id, 1, 0.5)", cid), Path(args[0]) / f"{cid}.png")
        elif mode == "covers":
            for cid in args[1:] or page.evaluate("() => studio.ids"):
                t = time.time()
                save(page.evaluate("(id) => studio.cover(id)", cid), Path(args[0]) / f"{cid}.png")
                print(f"  {time.time() - t:.1f}s", flush=True)
        elif mode == "both":                                     # raw and titled in one go
            for cid in args[1:] or page.evaluate("() => studio.ids"):
                fresh()
                raw = sound(page.evaluate("(id) => studio.cover(id)", cid))
                save(raw, Path(args[0]) / "raw" / f"{cid}.png")
                save(lettered(raw, page.evaluate("([id, raw]) => studio.title(id, raw)", [cid, raw])), Path(args[0]) / "titled" / f"{cid}.png")
        elif mode == "draft":                                    # titled, worked coarse: for judging the staging
            for cid in args[1:] or page.evaluate("() => studio.ids"):
                cid, _, look = cid.partition("@")
                fresh()
                raw = sound(page.evaluate("([id, look]) => studio.cover(id, 1, 1, look || undefined)", [cid, look]))
                save(page.evaluate("([id, raw, look]) => studio.title(id, raw, look || undefined)", [cid, raw, look]), Path(args[0]) / f"{cid}{'__' + look if look else ''}.png")
        elif mode in ("looks", "relooks"):                                    # every cover in every finish it does not already wear
            ids, looks, own = page.evaluate("() => [studio.ids, studio.looks, studio.own]")
            for cid in args[1:] or ids:
                fresh()
                for look in looks:
                    raw_at, done = (Path(args[0]) / k / cid / f"{cid}__{look}.jpg" for k in ("raw", "titled"))
                    if look == own[cid] or (mode == "looks" and done.exists()):
                        continue
                    raw = sound(page.evaluate("([id, look]) => studio.cover(id, 1.5, 1, look)", [cid, look]))
                    save(raw, raw_at)
                    save(lettered(raw, page.evaluate("([id, raw, look]) => studio.title(id, raw, look)", [cid, raw, look])), done)
        elif mode == "titles":
            for cid in args[2:] or page.evaluate("() => studio.ids"):
                raw = "data:image/png;base64," + base64.b64encode((Path(args[0]) / f"{cid}.png").read_bytes()).decode()
                save(page.evaluate("([id, raw]) => studio.title(id, raw)", [cid, raw]), Path(args[1]) / f"{cid}.png")
        browser.close()


main()
