"""Women's tee artwork: print files and shop images for the women's fit.

The women's tees are the Bella + Canvas 6400 relaxed tee, whose print
area is 10 x 12 in. (Printful's printfile 9: 1500x1800 at 150 DPI), smaller
than the Gildan 5000's 12 x 16 in. Each core design is taken from its
men's print file (public/merch/print/{design}-{side}-{ink}.png), the logo
red turned pink, and the whole 12 x 16 layout scaled into the 10 x 12 area
(x0.75 for the 300 DPI files, so nothing moves relative to the rest),
centred, at 300 DPI: 3000x3600.

Inks, by shirt:
  black -> "white" (white ink, pink accents)
  white -> "ink"   (near-black ink, pink accents)
  pink  -> "rose"  (near-black ink, deeper rose accents, so they show on pink)

Shop images are drawn the way Printful's mockup generator does it, from
its own bc6400 "ghost" templates (passed in as a folder, see TEMPLATE_DIR): the
shirt colour, the print in the template's print area, then the template's
shading on top. The template's opaque white surround becomes transparent,
and both sides share one crop, so the turntable lines up like the men's.

Writes public/merch/print/{design}-womens-{side}-{ink}.png and
public/merch/{3d,4k}/{design}-womens-{color}-{side}.webp.
Run from the repo root: python scripts/make-womens-tee-files.py [template dir]
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PRINT = ROOT / "public/merch/print"
OUT3D = ROOT / "public/merch/3d"
OUT4K = ROOT / "public/merch/4k"

DESIGNS = ("big-s", "built-rated-ranked", "wordmark")
SIDES = ("front", "back")

RED = (225, 20, 31)  # #E1141F, the logo red in the men's files
PINK = (247, 95, 160)  # #F75FA0
ROSE = (214, 38, 112)  # #D62670, reads on the pink shirt

# shirt colour -> (Printful swatch, ink file, source ink, accent)
SHIRTS = {
    "black": ("#171717", "white"),
    "white": ("#ffffff", "ink"),
    "pink": ("#fec4ce", "rose"),
}
INKS = {"white": ("white", PINK), "ink": ("ink", PINK), "rose": ("ink", ROSE)}

PW, PH = 3000, 3600  # 10 x 12 in. at 300 DPI

# Printful's bc6400 "ghost" templates (1000x1000), front and back, as
# listed by GET /mockup-generator/templates/360 (the same image for every
# colour). Pass the folder holding them as front.png and back.png.
TEMPLATE_DIR = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / ".ad-work/womens/tpl"

# Print area in the 3000x3000 template space: width, height, top, left.
AREA = {"front": (1138, 1368, 372, 930), "back": (1138, 1368, 233, 930)}

SIZE_3D = (823, 979)
SIZE_4K = (3292, 3916)


def recolor(im: Image.Image, accent: tuple[int, int, int]) -> Image.Image:
    """Moves every reddish pixel from the logo red toward `accent`, in
    proportion to how red it is, so anti-aliased edges and the halftones
    blend the same way they did in red."""
    a = np.asarray(im.convert("RGBA")).astype(np.float32)
    rgb = a[..., :3]
    span = RED[0] - max(RED[1], RED[2])
    t = np.clip((rgb[..., 0] - np.maximum(rgb[..., 1], rgb[..., 2])) / span, 0, 1)
    t[t <= 0.08] = 0
    delta = np.array(accent, np.float32) - np.array(RED, np.float32)
    a[..., :3] = np.clip(rgb + t[..., None] * delta, 0, 255)
    return Image.fromarray(np.round(a).astype(np.uint8), "RGBA")


def fit_print(src: Image.Image) -> Image.Image:
    """The 12 x 16 layout scaled whole into the 10 x 12 area, centred."""
    scale = PH / src.height
    art = src.resize((round(src.width * scale), PH), Image.LANCZOS)
    out = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
    out.alpha_composite(art, ((PW - art.width) // 2, 0))
    return out


def print_files() -> dict[tuple[str, str, str], Image.Image]:
    files = {}
    for design in DESIGNS:
        for side in SIDES:
            for ink, (source, accent) in INKS.items():
                src = Image.open(PRINT / f"{design}-{side}-{source}.png")
                im = fit_print(recolor(src, accent))
                name = f"{design}-womens-{side}-{ink}.png"
                im.save(PRINT / name, optimize=True, dpi=(300, 300))
                files[(design, side, ink)] = im
                print(name)
    return files


def template(side: str) -> Image.Image:
    return Image.open(TEMPLATE_DIR / f"{side}.png").convert("RGBA")


def shirt_mask(tpl: Image.Image) -> Image.Image:
    """Where the shirt is: the template is opaque white around it and a
    faint shading layer (alpha ~25) on it."""
    a = tpl.getchannel("A")
    return a.point(lambda v: 255 if v <= 40 else max(0, round((255 - v) * 255 / (255 - 40))))


def mockup(tpl: Image.Image, mask: Image.Image, side: str, swatch: str, art: Image.Image, scale: int) -> Image.Image:
    """The shirt at `scale` x the 1000px template, transparent around it."""
    w = tpl.width * scale
    k = w / 3000
    shirt = Image.new("RGBA", (w, w), swatch)
    aw, ah, top, left = AREA[side]
    printed = art.resize((round(aw * k), round(ah * k)), Image.LANCZOS)
    shirt.alpha_composite(printed, (round(left * k), round(top * k)))
    shade = tpl.resize((w, w), Image.LANCZOS)
    # only the shading, not the white surround
    shade.putalpha(Image.composite(shade.getchannel("A"), Image.new("L", (w, w), 0), mask.resize((w, w), Image.LANCZOS).point(lambda v: 255 if v > 250 else 0)))
    shirt.alpha_composite(shade)
    shirt.putalpha(mask.resize((w, w), Image.LANCZOS))
    return shirt


def crop_box(masks: list[Image.Image]) -> tuple[int, int, int, int]:
    """One box around both sides, padded to the shop images' 823:979."""
    boxes = [m.point(lambda v: 255 if v > 8 else 0).getbbox() for m in masks]
    x0, y0 = min(b[0] for b in boxes), min(b[1] for b in boxes)
    x1, y1 = max(b[2] for b in boxes), max(b[3] for b in boxes)
    pad = 11
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    w, h = x1 - x0, y1 - y0
    ratio = SIZE_3D[0] / SIZE_3D[1]
    if w / h < ratio:
        nw = h * ratio
        x0 -= (nw - w) / 2
        w = nw
    else:
        nh = w / ratio
        y0 -= (nh - h) / 2
        h = nh
    return (x0, y0, x0 + w, y0 + h)


def shop_images(files: dict[tuple[str, str, str], Image.Image]) -> None:
    tpls = {side: template(side) for side in SIDES}
    masks = {side: shirt_mask(tpls[side]) for side in SIDES}
    box = crop_box(list(masks.values()))
    for design in DESIGNS:
        for color, (swatch, ink) in SHIRTS.items():
            for side in SIDES:
                art = files[(design, side, ink)]
                for scale, size, out in ((1, SIZE_3D, OUT3D), (4, SIZE_4K, OUT4K)):
                    im = mockup(tpls[side], masks[side], side, swatch, art, scale)
                    b = tuple(round(v * scale) for v in box)
                    im = im.crop(b).resize(size, Image.LANCZOS)
                    name = f"{design}-womens-{color}-{side}.webp"
                    im.save(out / name, quality=88 if scale == 1 else 86, method=6)
                print(design, color, side)


def main() -> None:
    files = print_files()
    shop_images(files)


if __name__ == "__main__":
    main()
