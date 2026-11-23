from pathlib import Path
from PIL import Image

ANGLES = (-3, 3)      # frame 1 dan frame 2 (derajat)
DURATION = 200        # ms per frame
LOOPS = 10            # jumlah loop
ALPHA_CUTOFF = 128    # GIF hanya mendukung transparansi 1-bit

folder = Path(__file__).parent
out_dir = folder / "gif"
out_dir.mkdir(exist_ok=True)


def to_gif_frame(img: Image.Image) -> Image.Image:
    """Convert RGBA -> palette image dengan 1 index khusus transparan."""
    alpha = img.getchannel("A")
    # Hilangkan fringe warna dari piksel semi-transparan
    rgb = Image.new("RGB", img.size, (0, 0, 0))
    rgb.paste(img.convert("RGB"), mask=alpha)
    pal = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    # Geser index +1 agar index 0 bebas dipakai transparan
    lut = [0] * 256
    for i in range(255):
        lut[i] = i + 1
    pal = pal.point(lut)
    palette = pal.getpalette()[: 255 * 3]
    pal.putpalette([0, 0, 0] + palette)
    mask = alpha.point(lambda a: 255 if a < ALPHA_CUTOFF else 0)
    pal.paste(0, mask=mask)
    pal.info["transparency"] = 0
    return pal


for png in sorted(folder.glob("*.png")):
    src = Image.open(png).convert("RGBA")
    w, h = src.size
    side = max(w, h)  # pastikan canvas 1:1
    if w != h:
        sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        sq.paste(src, ((side - w) // 2, (side - h) // 2))
        src = sq

    frames = [
        to_gif_frame(src.rotate(a, resample=Image.Resampling.BICUBIC, expand=False))
        for a in ANGLES
    ]
    dest = out_dir / f"{png.stem}.gif"
    frames[0].save(
        dest,
        save_all=True,
        append_images=frames[1:],
        duration=DURATION,
        loop=LOOPS,
        disposal=2,
        transparency=0,
        optimize=False,
    )
    print("OK", dest.name, f"{side}x{side}", f"{dest.stat().st_size/1024:.0f} KB")
