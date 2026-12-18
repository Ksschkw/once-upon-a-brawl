import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(r"C:\Users\hmmm\once-upon-a-brawl")
LAUNCH = ROOT / "launch"
WONDER = base64.b64encode((ROOT / "public/fonts/wonderland.ttf").read_bytes()).decode()
AGAINST = base64.b64encode((ROOT / "public/fonts/against.ttf").read_bytes()).decode()

HTML = f"""<!doctype html><html><head><style>
@font-face {{ font-family: 'OnceFont'; src: url(data:font/ttf;base64,{WONDER}); }}
@font-face {{ font-family: 'BrawlFont'; src: url(data:font/ttf;base64,{AGAINST}); }}
</style></head><body><canvas id="c" width="1920" height="1080"></canvas>
<script>
function drawEmblem(g, cx, cy, R, color, stroke) {{
  g.save();
  g.strokeStyle = stroke;
  g.fillStyle = color;
  g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2.5;
  g.beginPath(); g.arc(cx, cy, R - 10, 0, Math.PI * 2); g.stroke();
  // simplified open book
  const by = cy + R * 0.16;
  g.lineWidth = 4; g.lineJoin = 'round';
  for (const s of [-1, 1]) {{
    g.beginPath();
    g.moveTo(cx, by);
    g.quadraticCurveTo(cx + s * R * 0.25, by - R * 0.14, cx + s * R * 0.52, by - R * 0.04);
    g.lineTo(cx + s * R * 0.52, by + R * 0.28);
    g.quadraticCurveTo(cx + s * R * 0.25, by + R * 0.18, cx, by + R * 0.32);
    g.closePath();
    g.stroke();
  }}
  // simplified cracked crown
  const top = cy - R * 0.52, base = cy - R * 0.04;
  g.beginPath();
  g.moveTo(cx - R * 0.38, base);
  g.lineTo(cx - R * 0.44, top + R * 0.12);
  g.lineTo(cx - R * 0.20, top + R * 0.28);
  g.lineTo(cx - R * 0.03, top);
  g.lineTo(cx + R * 0.02, top + R * 0.24);
  g.lineTo(cx + R * 0.06, top);
  g.lineTo(cx + R * 0.20, top + R * 0.28);
  g.lineTo(cx + R * 0.44, top + R * 0.12);
  g.lineTo(cx + R * 0.38, base);
  g.closePath();
  g.fill();
  g.fillRect(cx - R * 0.40, base + 3, R * 0.80, 6);
  g.restore();
}}

window.compose = async (imgDataUrl, style) => {{
  await document.fonts.ready;
  const img = new Image();
  img.src = imgDataUrl;
  await img.decode();
  const c = document.getElementById('c');
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1920, 1080);
  g.drawImage(img, 0, 0, 1920, 1080);

  let cx = 960, yOnce = 870, yBrawl = 995, sizeOnce = 86, sizeBrawl = 148, tilt = -0.05;
  let onceFill = '#f0c45c', brawlFill = '#ff3440', emblemX = 960, emblemY = 760, emblemR = 46, showEmblem = true;

  if (style === 'viltrumite') {{
    const grad = g.createLinearGradient(0, 740, 0, 1080);
    grad.addColorStop(0, 'rgba(10,14,20,0)');
    grad.addColorStop(1, 'rgba(10,14,20,0.84)');
    g.fillStyle = grad;
    g.fillRect(0, 740, 1920, 340);
    cx = 960; yOnce = 895; yBrawl = 1020; sizeOnce = 84; sizeBrawl = 142; tilt = -0.03;
    emblemX = 1460; emblemY = 945; emblemR = 54;
  }} else if (style === 'blazing_nonai') {{
    cx = 260; yOnce = 115; yBrawl = 225; sizeOnce = 64; sizeBrawl = 114; tilt = -0.06;
    emblemX = 260; emblemY = 325; emblemR = 42;
  }} else if (style === 'blazing_ai') {{
    cx = 225; yOnce = 115; yBrawl = 220; sizeOnce = 62; sizeBrawl = 108; tilt = -0.06;
    emblemX = 225; emblemY = 320; emblemR = 40;
  }} else if (style === 'kof02_left') {{
    cx = 430; yOnce = 310; yBrawl = 460; sizeOnce = 94; sizeBrawl = 168; tilt = -0.07;
    onceFill = '#ffffff'; brawlFill = '#0d070b';
    emblemX = 430; emblemY = 600; emblemR = 52;
  }} else if (style === 'kof02_right') {{
    cx = 1520; yOnce = 310; yBrawl = 460; sizeOnce = 94; sizeBrawl = 168; tilt = -0.05;
    onceFill = '#ffffff'; brawlFill = '#0d070b';
    emblemX = 1520; emblemY = 600; emblemR = 52;
  }} else if (style === 'sf') {{
    cx = 1520; yOnce = 145; yBrawl = 270; sizeOnce = 78; sizeBrawl = 136; tilt = -0.05;
    onceFill = '#1b0d0a'; brawlFill = '#d82232';
    emblemX = 1520; emblemY = 385; emblemR = 46;
  }}

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';

  // "Once Upon a" on ONE line (Beyond Wonderland)
  g.font = `${{sizeOnce}}px OnceFont`;
  g.fillStyle = style === 'sf' ? 'rgba(255,250,240,0.9)' : '#120503';
  g.fillText('Once Upon a', cx + 4, yOnce + 5);
  g.fillStyle = onceFill;
  g.fillText('Once Upon a', cx, yOnce);

  // "BRAWL" on second line (Against Myself)
  g.save();
  g.translate(cx, yBrawl);
  g.rotate(tilt);
  g.font = `${{sizeBrawl}}px BrawlFont`;
  g.lineWidth = 14;
  g.lineJoin = 'round';
  g.strokeStyle = style.startsWith('kof02') ? '#ffffff' : '#120503';
  g.strokeText('BRAWL', 0, 0);
  g.fillStyle = brawlFill;
  g.fillText('BRAWL', 0, 0);
  g.restore();

  if (showEmblem) {{
    const ec = style.startsWith('kof02') ? '#ffffff' : style === 'sf' ? '#1b0d0a' : '#f0c45c';
    drawEmblem(g, emblemX, emblemY, emblemR, ec, ec);
  }}
  return c.toDataURL('image/png');
}};
</script></body></html>"""

TARGETS = [
    ("cover_viltrumite_nonai_1_clean.png", "cover_viltrumite_nonai_1_cover.png", "viltrumite"),
    ("cover_viltrumite_nonai_2_clean.png", "cover_viltrumite_nonai_2_cover.png", "viltrumite"),
    ("cover_viltrumite_ai_clean.png", "cover_viltrumite_ai_cover.png", "viltrumite"),
    ("cover_blazing_nonai_1_clean.png", "cover_blazing_nonai_1_cover.png", "blazing_nonai"),
    ("cover_blazing_nonai_2_clean.png", "cover_blazing_nonai_2_cover.png", "blazing_nonai"),
    ("cover_blazing_ai_clean.png", "cover_blazing_ai_cover.png", "blazing_ai"),
    ("cover_kof02_nonai_1_clean.png", "cover_kof02_nonai_1_cover.png", "kof02_left"),
    ("cover_kof02_nonai_2_clean.png", "cover_kof02_nonai_2_cover.png", "kof02_right"),
    ("cover_sf_nonai_1_clean.png", "cover_sf_nonai_1_cover.png", "sf"),
    ("cover_sf_nonai_2_clean.png", "cover_sf_nonai_2_cover.png", "sf"),
]

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    page = b.new_page(viewport={"width": 1920, "height": 1080})
    page.set_content(HTML)
    for src_name, dst_name, style in TARGETS:
        src = LAUNCH / src_name
        if not src.exists():
            print("MISSING:", src_name)
            continue
        b64 = "data:image/png;base64," + base64.b64encode(src.read_bytes()).decode()
        out_url = page.evaluate("([d, s]) => window.compose(d, s)", [b64, style])
        (LAUNCH / dst_name).write_bytes(base64.b64decode(out_url.split(",", 1)[1]))
        print("WROTE:", dst_name, flush=True)
    b.close()
