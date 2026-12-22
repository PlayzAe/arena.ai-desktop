"""Draws the installer's pictures from the app's own logo. Run it again after the logo changes:  python installer/art.py"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
LOGO = Image.open(HERE.parent / "electron" / "icon.png").convert("RGBA")
INK, SOFT, BACK = "#f4f1ea", "#a5a196", "#121210"


def font(size, bold=False):
    for name in ("seguisb.ttf" if bold else "segoeui.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size)


def picture(name, size, back, logo, at, words=()):
    im = Image.new("RGB", size, back)
    mark = LOGO.resize((logo, logo), Image.LANCZOS)
    im.paste(mark, at, mark)
    draw = ImageDraw.Draw(im)
    for xy, text, f, colour in words:
        draw.text(xy, text, font=f, fill=colour)
    im.save(HERE / name)


# Twice the size Windows shows them at, so they stay sharp on dense screens.
picture("sidebar.bmp", (328, 628), BACK, 168, (80, 150),
        [((40, 500), "Arena Desktop", font(36, True), INK), ((40, 548), "Unofficial, free and open", font(20), SOFT)])
picture("header.bmp", (300, 114), "white", 84, (200, 15))
picture("splash.bmp", (460, 260), BACK, 104, (178, 44),
        [((133, 164), "Arena Desktop", font(28, True), INK), ((126, 206), "Unpacking, one moment", font(18), SOFT)])
