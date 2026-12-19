from pathlib import Path
from PIL import Image
import pillow_heif

pillow_heif.register_heif_opener()

root = Path(__file__).resolve().parent.parent
src = root / "Certificates"
out = root / "assets" / "certificates"
out.mkdir(parents=True, exist_ok=True)

upright = {
    "IMG_4761", "IMG_4762", "IMG_4783", "IMG_4787",
    "IMG_4795", "IMG_4796", "IMG_4797", "IMG_4800",
    "IMG_4802", "IMG_4803", "IMG_4805",
}
# Photographed sideways. Most need a clockwise turn; this one was turned the other way.
rotate_ccw = {"IMG_4804"}

files = sorted(src.glob("IMG_*.HEIC"))
print("count", len(files))
for path in files:
    image = Image.open(path).convert("RGB")
    if path.stem in rotate_ccw:
        image = image.rotate(90, expand=True)
    elif path.stem not in upright:
        image = image.rotate(270, expand=True)

    full = image.copy()
    full.thumbnail((2800, 2800), Image.Resampling.LANCZOS)
    full_path = out / f"{path.stem.lower()}.jpg"
    full.save(full_path, "JPEG", quality=90, optimize=True, progressive=True)

    thumb = image.copy()
    thumb.thumbnail((1100, 1100), Image.Resampling.LANCZOS)
    thumb_path = out / f"{path.stem.lower()}-thumb.jpg"
    thumb.save(thumb_path, "JPEG", quality=82, optimize=True, progressive=True)
    print(path.stem, image.size, full.size, full_path.stat().st_size)
