"""One-off image conversion (Pillow with AVIF + WebP).
usage: python tests/tools/images.py <dir with 8bit.png, udvar.png, vendordeb.png and afterhours.png>
Portraits keep their natural colour and alpha.
"""
import sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
out = root / "assets" / "img"
out.mkdir(parents=True, exist_ok=True)


def resized(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def portrait(src, name, fallback):
    im = Image.open(root / src).convert("RGBA")
    for w in (480, 800):
        r = resized(im, w)
        r.save(out / f"{name}-{w}.avif", quality=55, speed=2)
        r.save(out / f"{name}-{w}.webp", quality=75, method=6)
    resized(im, 480).save(out / f"{name}-480.{fallback}", optimize=True)


portrait("avatar.png", "portrait", "png")
portrait("richardatkari2.png", "portrait-front", "png")

shots = Path(sys.argv[1])
for name in ("8bit", "udvar", "vendordeb", "afterhours"):
    im = Image.open(shots / f"{name}.png").convert("RGB")
    for w in (640, 1200):
        r = resized(im, w)
        r.save(out / f"{name}-{w}.avif", quality=50, speed=2)
        r.save(out / f"{name}-{w}.webp", quality=72, method=6)
        r.save(out / f"{name}-{w}.jpg", quality=78, optimize=True, progressive=True)

for f in sorted(out.iterdir()):
    print(f"{f.stat().st_size / 1024:8.1f} KB  {f.name}")
