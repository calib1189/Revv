"""Men's tee shop images on the Comfort Colors 1717.

The men's tees moved from the Gildan 5000 to the Comfort Colors 1717
(printed by Monster Digital through Printify) in Dec 2026. The print files
don't change: they are 3:4 like the 1717's 12 x 16 in. print area. This
redraws the shop images, the way Printful's mockup generator does it, from
Printful's own cc1717 "ghost" templates (1000x1000, front and back, as
listed by GET /mockup-generator/templates/586; pass the folder holding them
as front.png and back.png): the shirt colour, the print in the template's
print area, then the template's shading on top. The template's opaque white
surround becomes transparent, and both sides share one crop, so the
turntable lines up.

Only the core designs, in the colours the men's 1717 is sold in (black,
Pepper as "grey", white); the ended Sunset drop keeps its old images.

Writes public/merch/{3d,4k}/{design}-{color}-{side}.webp.
Run from the repo root: python scripts/make-1717-tee-photos.py [template dir]
"""

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PRINT = ROOT / "public/merch/print"
OUT3D = ROOT / "public/merch/3d"
OUT4K = ROOT / "public/merch/4k"

DESIGNS = ("big-s", "built-rated-ranked", "wordmark")
SIDES = ("front", "back")

# shirt colour -> (Printful's 1717 colour code, print file ink)
SHIRTS = {
    "black": ("#1b1b1c", "white"),
    "grey": ("#514f4c", "white"),  # Pepper
    "white": ("#ffffff", "ink"),
}
# designs with their own file for the grey shirt (products.ts printFor)
PRINT_FOR_GREY = {"built-rated-ranked": "heather", "wordmark": "heather"}

TEMPLATE_DIR = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / ".ad-work/cc1717/tpl"

# Print area in the 3000x3000 template space: width, height, top, left.
AREA = {"front": (1074, 1432, 473, 958), "back": (1074, 1432, 295, 950)}

SIZE_3D = (823, 979)
SIZE_4K = (3292, 3916)


def template(side: str) -> Image.Image:
    return Image.open(TEMPLATE_DIR / f"{side}.png").convert("RGBA")


def shirt_mask(tpl: Image.Image) -> Image.Image:
    """Where the shirt is: the template is opaque white around it and a
    faint shading layer (alpha ~25-75) on it."""
    a = tpl.getchannel("A")
    return a.point(lambda v: 255 if v <= 90 else max(0, round((255 - v) * 255 / (255 - 90))))


def mockup(tpl: Image.Image, mask: Image.Image, side: str, swatch: str, art: Image.Image, scale: int) -> Image.Image:
    """The shirt at `scale` x the 1000px template, transparent around it."""
    w = tpl.width * scale
    k = w / 3000
    shirt = Image.new("RGBA", (w, w), swatch)
    aw, ah, top, left = AREA[side]
    printed = art.resize((round(aw * k), round(ah * k)), Image.LANCZOS)
    shirt.alpha_composite(printed, (round(left * k), round(top * k)))
    shade = tpl.resize((w, w), Image.LANCZOS)
    big = mask.resize((w, w), Image.LANCZOS)
    # only the shading, not the white surround
    shade.putalpha(Image.composite(shade.getchannel("A"), Image.new("L", (w, w), 0), big.point(lambda v: 255 if v > 250 else 0)))
    shirt.alpha_composite(shade)
    shirt.putalpha(big)
    return shirt


def crop_box(masks: list[Image.Image]) -> tuple[float, float, float, float]:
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


def main() -> None:
    tpls = {side: template(side) for side in SIDES}
    masks = {side: shirt_mask(tpls[side]) for side in SIDES}
    box = crop_box(list(masks.values()))
    for design in DESIGNS:
        for color, (swatch, ink) in SHIRTS.items():
            file_ink = PRINT_FOR_GREY.get(design, ink) if color == "grey" else ink
            for side in SIDES:
                art = Image.open(PRINT / f"{design}-{side}-{file_ink}.png").convert("RGBA")
                for scale, size, out in ((1, SIZE_3D, OUT3D), (4, SIZE_4K, OUT4K)):
                    im = mockup(tpls[side], masks[side], side, swatch, art, scale)
                    b = tuple(round(v * scale) for v in box)
                    im = im.crop(b).resize(size, Image.LANCZOS)
                    im.save(out / f"{design}-{color}-{side}.webp", quality=88 if scale == 1 else 86, method=6)
            print(design, color)


if __name__ == "__main__":
    main()
