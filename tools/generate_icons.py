"""Generate PWA icons for 云拾 (run: python tools/generate_icons.py)."""
from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parent.parent / "pwa" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
FONT_PATH = r"C:\Windows\Fonts\msyhbd.ttc"
SERIF_FONT_PATH = r"C:\Windows\Fonts\simsun.ttc"


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def background(size):
    """Dark diagonal gradient with warm red glow from the top-right."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    t = (x + y) / (2 * size)
    c1 = np.array([25, 18, 17], dtype=np.float32)
    c2 = np.array([10, 7, 7], dtype=np.float32)
    base = c1[None, None, :] * (1 - t[..., None]) + c2[None, None, :] * t[..., None]
    # warm glow
    gx, gy = size * 0.84, size * 0.08
    d = np.sqrt((x - gx) ** 2 + (y - gy) ** 2) / (size * 0.72)
    glow = np.clip(1 - d, 0, 1) ** 2.2
    glow_color = np.array([255, 78, 56], dtype=np.float32)
    base = base + glow[..., None] * glow_color[None, None, :] * 0.22
    # faint lower-left amber lift
    gx2, gy2 = size * 0.04, size * 0.9
    d2 = np.sqrt((x - gx2) ** 2 + (y - gy2) ** 2) / (size * 0.6)
    glow2 = np.clip(1 - d2, 0, 1) ** 2
    base = base + glow2[..., None] * np.array([255, 157, 95], dtype=np.float32)[None, None, :] * 0.07
    base = np.clip(base, 0, 255).astype(np.uint8)
    return Image.fromarray(base, "RGB").convert("RGBA")


def draw_logo(img, size, scale=1.0):
    draw = ImageDraw.Draw(img, "RGBA")
    cx, cy = size / 2, size / 2 + size * 0.015
    r = size * 0.335 * scale

    # soft shadow behind the disc
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse((cx - r * 1.03, cy - r * 0.86, cx + r * 1.03, cy + r * 1.14), fill=(0, 0, 0, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(size * 0.045))
    img.alpha_composite(shadow)

    # disc gradient
    disc = Image.new("RGBA", (int(r * 2.3), int(r * 2.3)), (0, 0, 0, 0))
    dw, dh = disc.size
    yy, xx = np.mgrid[0:dh, 0:dw].astype(np.float32)
    tt = np.clip((xx + yy) / (dw + dh), 0, 1)
    c1 = np.array([255, 137, 100], dtype=np.float32)
    c2 = np.array([215, 35, 47], dtype=np.float32)
    c3 = np.array([162, 22, 36], dtype=np.float32)
    grad = np.where(tt[..., None] < 0.55,
                    c1[None, None, :] + (c2 - c1)[None, None, :] * (tt[..., None] / 0.55),
                    c2[None, None, :] + (c3 - c2)[None, None, :] * ((tt[..., None] - 0.55) / 0.45))
    alpha = np.zeros((dh, dw), dtype=np.uint8)
    yy0, xx0 = np.mgrid[0:dh, 0:dw]
    mask = (xx0 - dw / 2) ** 2 + (yy0 - dh / 2) ** 2 <= (dw * 0.43) ** 2
    alpha[mask] = 255
    disc = Image.fromarray(np.dstack([np.clip(grad, 0, 255).astype(np.uint8), alpha]), "RGBA")
    img.alpha_composite(disc, (int(cx - dw / 2), int(cy - dh / 2)))

    # vinyl grooves
    for radius, alpha_value in ((r * 0.94, 80), (r * 0.86, 55), (r * 0.78, 38)):
        draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), outline=(255, 244, 232, alpha_value), width=max(2, int(size * 0.0025)))
    # highlight arc
    draw.arc((cx - r * 0.9, cy - r * 0.9, cx + r * 0.9, cy + r * 0.9), 200, 252, fill=(255, 239, 224, 115), width=max(4, int(size * 0.009)))

    # dark centre
    inner = r * 0.64
    draw.ellipse((cx - inner, cy - inner, cx + inner, cy + inner), fill=(19, 12, 12, 255), outline=(255, 233, 212, 48), width=max(2, int(size * 0.0035)))

    # character
    font_size = int(r * 0.86)
    try:
        font = ImageFont.truetype(SERIF_FONT_PATH, font_size)
    except OSError:
        font = ImageFont.truetype(FONT_PATH, font_size)
    text = "拾"
    box = draw.textbbox((0, 0), text, font=font)
    tw, th = box[2] - box[0], box[3] - box[1]
    tx = cx - tw / 2 - box[0]
    ty = cy - th / 2 - box[1] - size * 0.005
    draw.text((tx + size * 0.005, ty + size * 0.007), text, font=font, fill=(0, 0, 0, 145))
    draw.text((tx, ty), text, font=font, fill=(255, 244, 232, 255))

    # tiny sound bars on the lower right of the disc
    bar_x = cx + r * 0.58
    bar_y = cy + r * 0.2
    for i, (w, h) in enumerate(((0.036, 0.1), (0.036, 0.17), (0.036, 0.12))):
        x0 = bar_x + i * r * 0.065
        draw.rounded_rectangle((x0, bar_y, x0 + r * w, bar_y + r * h), radius=r * 0.018, fill=(255, 236, 218, 210))


def rounded_mask(size, radius):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def make_icon(size, scale=1.0, rounded=False):
    # supersample for clean edges
    ss = size * 2
    img = background(ss)
    draw_logo(img, ss, scale)
    if rounded:
        img.putalpha(rounded_mask(ss, int(ss * 0.225)))
    return img.resize((size, size), Image.LANCZOS)


def main():
    # Standard icons ("any") with rounded corners.
    make_icon(192, rounded=True).save(OUT / "icon-192.png")
    make_icon(512, rounded=True).save(OUT / "icon-512.png")
    # Maskable: full-bleed background and a smaller logo inside the safe zone.
    make_icon(512, scale=0.82, rounded=False).save(OUT / "maskable-512.png")
    # Apple touch icon: opaque square.
    make_icon(180, scale=0.94, rounded=False).save(OUT / "apple-touch-icon.png")
    make_icon(32, scale=1.12, rounded=True).save(OUT / "favicon-32.png")
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
