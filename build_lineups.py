"""Stitch normal references, T-pose references, and a top/bottom column-aligned comparison."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

BASE_DIR = Path(r"C:\Users\hmmm\once-upon-a-brawl\references")
GEN_DIR = BASE_DIR / "generated"
TPOSE_DIR = BASE_DIR / "tpose"

OUT_NORMAL = BASE_DIR / "all_references_lineup.png"
OUT_TPOSE = BASE_DIR / "all_references_tpose_lineup.png"
OUT_COMPARE = BASE_DIR / "comparison_normal_vs_tpose.png"

# Explicit ordered pairs: (display_name, normal_filename, tpose_filename)
CHARACTERS = [
    ("Big Bad Wolf", "bigbad wolf.webp", "bigbad_wolf_tpose.png"),
    ("Duckling", "duckling.webp", "duckling_tpose.png"),
    ("Goldilocks", "goldilocks.webp", "goldilocks_tpose.png"),
    ("Jack", "jack.webp", "jack_tpose.png"),
    ("Peter Pan", "peter pan.webp", "peter_pan_tpose.png"),
    ("Pinocchio", "pinochio.webp", "pinochio_tpose.png"),
    ("Red Riding Hood", "red riding hood.webp", "red_riding_hood_tpose.png"),
    ("Sleeping Beauty", "sleeping beauty.png", "sleeping_beauty_tpose.png"),
    ("Snow White", "snowwhite (2).webp", "snowwhite_tpose.png"),
]

TARGET_ROW_H = 1200
GAP_X = 300
GAP_Y = 160
PAD_X = 250
PAD_Y = 120


def load_scaled(path: Path, target_h: int) -> Image.Image:
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    scale = target_h / im.height
    new_w = max(1, round(im.width * scale))
    return im.resize((new_w, target_h), Image.Resampling.LANCZOS)


def stitch_single_row(images: list[Image.Image], out_path: Path, gap_x: int = 400) -> None:
    max_h = max(im.height for im in images)
    total_w = sum(im.width for im in images) + gap_x * (len(images) - 1) + PAD_X * 2
    total_h = max_h + PAD_Y * 2
    canvas = Image.new("RGB", (total_w, total_h), (255, 255, 255))

    x = PAD_X
    for im in images:
        y = PAD_Y + (max_h - im.height)
        canvas.paste(im, (x, y))
        x += im.width + gap_x

    canvas.save(out_path, format="PNG", optimize=True)
    print(f"Saved {out_path.name}: {total_w}x{total_h}")


def main() -> None:
    normal_raw = [
        ImageOps.exif_transpose(Image.open(GEN_DIR / norm)).convert("RGB")
        for _, norm, _ in CHARACTERS
    ]
    tpose_raw = [
        ImageOps.exif_transpose(Image.open(TPOSE_DIR / tp)).convert("RGB")
        for _, _, tp in CHARACTERS
    ]

    stitch_single_row(normal_raw, OUT_NORMAL, gap_x=700)
    stitch_single_row(tpose_raw, OUT_TPOSE, gap_x=400)

    # Scale both rows to the same height so columns align 1-to-1 top vs bottom
    normal_scaled = [load_scaled(GEN_DIR / norm, TARGET_ROW_H) for _, norm, _ in CHARACTERS]
    tpose_scaled = [load_scaled(TPOSE_DIR / tp, TARGET_ROW_H) for _, _, tp in CHARACTERS]

    col_widths = [
        max(n.width, t.width) for n, t in zip(normal_scaled, tpose_scaled)
    ]
    total_w = sum(col_widths) + GAP_X * (len(CHARACTERS) - 1) + PAD_X * 2
    total_h = PAD_Y * 2 + TARGET_ROW_H * 2 + GAP_Y

    compare = Image.new("RGB", (total_w, total_h), (255, 255, 255))
    draw = ImageDraw.Draw(compare)

    x = PAD_X
    top_y = PAD_Y
    bot_y = PAD_Y + TARGET_ROW_H + GAP_Y

    for (name, _, _), n_im, t_im, col_w in zip(
        CHARACTERS, normal_scaled, tpose_scaled, col_widths
    ):
        n_x = x + (col_w - n_im.width) // 2
        t_x = x + (col_w - t_im.width) // 2
        compare.paste(n_im, (n_x, top_y))
        compare.paste(t_im, (t_x, bot_y))
        # Subtle divider line between normal and t-pose
        draw.line(
            [(x, PAD_Y + TARGET_ROW_H + GAP_Y // 2), (x + col_w, PAD_Y + TARGET_ROW_H + GAP_Y // 2)],
            fill=(210, 210, 210),
            width=3,
        )
        x += col_w + GAP_X

    compare.save(OUT_COMPARE, format="PNG", optimize=True)
    size_mb = OUT_COMPARE.stat().st_size / (1024 * 1024)
    print(f"Saved {OUT_COMPARE.name}: {total_w}x{total_h} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
