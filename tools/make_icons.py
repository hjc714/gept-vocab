"""Draw the app icons (needs Pillow). Run: python tools/make_icons.py"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "icons")
BLUE, RED, YELLOW, INK = (35, 80, 216), (229, 72, 77), (255, 228, 92), (27, 31, 42)


def font(size):
    for f in ["C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/segoeuib.ttf"]:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def draw(size):
    s = 1024
    im = Image.new("RGB", (s, s), BLUE)
    d = ImageDraw.Draw(im)
    # back card
    back = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bd = ImageDraw.Draw(back)
    bd.rounded_rectangle([250, 230, 820, 760], 48, fill=(255, 255, 255, 120))
    back = back.rotate(-8, center=(512, 512), resample=Image.BICUBIC)
    im.paste(back, (0, 0), back)
    # front card
    d.rounded_rectangle([200, 270, 800, 800], 48, fill=(255, 255, 255))
    d.rectangle([262, 270, 274, 800], fill=RED)
    for y in range(420, 800, 90):
        d.line([290, y, 770, y], fill=(220, 230, 248), width=6)
    # highlighter + letters
    d.rounded_rectangle([320, 470, 720, 620], 20, fill=YELLOW)
    f = font(260)
    d.text((520, 540), "Ab", font=f, fill=INK, anchor="mm")
    return im.resize((size, size), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    draw(192).save(os.path.join(OUT, "icon-192.png"))
    draw(512).save(os.path.join(OUT, "icon-512.png"))
    draw(180).save(os.path.join(OUT, "apple-touch-icon.png"))
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
