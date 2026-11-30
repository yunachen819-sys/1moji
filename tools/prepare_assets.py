#!/usr/bin/env python3
"""Prepare the 1moji site assets from the original sticker artwork.

Runs with the bundled Python (Pillow + numpy). It:
1. cuts the stickers out of their photographed white/grey backgrounds,
2. trims and removes stray shadow lines,
3. lays out three 4:3 pack covers,
4. copies the short MP4 loops and builds a favicon.

Usage: python3 tools/prepare_assets.py
"""
from pathlib import Path
from collections import deque
import math, random, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]  # 表情包/
SITE = ROOT / "1moji-site"
SRC = ROOT / "表情包原型图"
OUT_STICKERS = SITE / "assets/img/stickers"
OUT_COVERS = SITE / "assets/img/covers"
OUT_VIDEO = SITE / "assets/video"
OUT_IMG = SITE / "assets/img"

COLLECTION = "小毛蛋表情合集_清晰版.png"

CHARACTERS = {
    "maodan": {
        "source": "小毛蛋",
        "stickers": {
            "smug": ("file", "截屏2026-11-26 18.33.44.png"),
            "cry": ("file", "截屏2026-11-26 18.34.00.png"),
            "shocked": ("file", "截屏2026-11-26 18.34.09.png"),
            "happy": ("file", "截屏2026-11-26 18.34.21.png"),
            "flat": ("file", "截屏2026-11-26 18.34.30.png"),
            "sleep": ("file", "截屏2026-11-26 18.34.51.png"),
            "nervous": ("file", "截屏2026-11-26 18.35.01.png"),
            "angry": ("collection", (3, 1)),  # col, row = bottom-right cell, cleaner edges
        },
    },
    "mamie": {
        "source": "马咩猪",
        "stickers": {
            "hello": ("file", "马咩猪原型图.jpg"),
            "study": ("file", "截屏2026-09-28 12.12.39.png"),
            "yawn": ("file", "截屏2026-09-28 12.12.44.png"),
            "books": ("file", "截屏2026-09-28 12.12.49.png"),
            "boba": ("file", "截屏2026-09-28 12.12.59.png"),
            "sleep": ("file", "截屏2026-09-28 12.13.04.png"),
            "full": ("file", "截屏2026-09-28 12.13.09.png"),
            "homework": ("file", "截屏2026-09-28 12.13.14.png"),
        },
    },
    "potato": {
        "source": "土豆地雷",
        "stickers": {
            "angry": ("file", "20261009-200536.png"),
            "grumpy": ("file", "截屏2026-10-09 19.40.33.png"),
            "blush": ("file", "截屏2026-10-09 19.40.38.png"),
            "cry": ("file", "截屏2026-10-09 19.40.56.png"),
            "shocked": ("file", "截屏2026-10-09 19.41.01.png"),
            "surprised": ("file", "截屏2026-10-09 19.41.06.png"),
            "happy": ("file", "截屏2026-10-09 19.41.11.png"),
            "sad": ("file", "截屏2026-10-09 19.41.18.png"),
        },
    },
}


def load_source(info, spec):
    kind, value = spec
    if kind == "collection":
        sheet = Image.open(SRC / info["source"] / COLLECTION)
        w, h = sheet.size
        cw, ch = w // 4, h // 2
        col, row = value
        return sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))
    return Image.open(SRC / info["source"] / value)


def flood_mask(candidate):
    """Return a boolean mask of the candidate area connected to the border."""
    h, w = candidate.shape
    seen = bytearray(h * w)
    q = deque()

    def push(x, y):
        idx = y * w + x
        if candidate[y, x] and not seen[idx]:
            seen[idx] = 1
            q.append(idx)

    for x in range(w):
        push(x, 0)
        push(x, h - 1)
    for y in range(h):
        push(0, y)
        push(w - 1, y)
    while q:
        idx = q.popleft()
        y, x = divmod(idx, w)
        if x > 0:
            push(x - 1, y)
        if x + 1 < w:
            push(x + 1, y)
        if y > 0:
            push(x, y - 1)
        if y + 1 < h:
            push(x, y + 1)
    return np.frombuffer(bytes(seen), dtype=np.uint8).reshape(h, w).astype(bool)


def components(alpha):
    """Connected components of the opaque pixels, used to drop stray shadows."""
    h, w = alpha.shape
    seen = np.zeros((h, w), dtype=bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if alpha[y, x] and not seen[y, x]:
                q = deque([(x, y)])
                seen[y, x] = True
                coords = []
                while q:
                    cx, cy = q.popleft()
                    coords.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and alpha[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            q.append((nx, ny))
                comps.append(coords)
    return comps


def cutout(src_img, dst):
    im = src_img.convert("RGBA")
    flat = Image.new("RGBA", im.size, (255, 255, 255, 255))
    flat.alpha_composite(im)
    rgb = np.asarray(flat.convert("RGB")).astype(np.int16)
    h, w, _ = rgb.shape
    mn, mx = rgb.min(axis=2), rgb.max(axis=2)
    # Paper/phone-shot background is neutral and bright. Cream/pink/yellow ink is not.
    candidate = (mn >= 180) & ((mx - mn) <= 20)
    bg = flood_mask(candidate)
    alpha = np.where(bg, 0, 255).astype(np.uint8)

    # Kill the pale anti-aliasing halo around the ink.
    for _ in range(2):
        trans = alpha == 0
        grow = np.zeros_like(trans)
        grow[1:, :] |= trans[:-1, :]
        grow[:-1, :] |= trans[1:, :]
        grow[:, 1:] |= trans[:, :-1]
        grow[:, :-1] |= trans[:, 1:]
        pale = (mn >= 225) & ((mx - mn) <= 22)
        alpha[grow & (~trans) & pale] = 0

    # Stray grey lines/shadows become tiny disconnected components.
    comps = components(alpha > 0)
    if comps:
        largest = max(comps, key=len)
        for comp in comps:
            if comp is largest or len(comp) > len(largest) * 0.012:
                continue
            ys = [p[1] for p in comp]
            xs = [p[0] for p in comp]
            sample = rgb[ys, xs]
            chroma = sample.max(axis=1) - sample.min(axis=1)
            if chroma.mean() < 25 and sample.mean() > 115:
                for x, y in comp:
                    alpha[y, x] = 0

    out = flat.copy()
    out.putalpha(Image.fromarray(alpha))
    bbox = out.getbbox()
    if bbox:
        pad = 10
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad),
                min(w, bbox[2] + pad), min(h, bbox[3] + pad))
        out = out.crop(bbox)
    out.thumbnail((720, 720), Image.LANCZOS)
    out.save(dst, optimize=True)
    return out


def paper_grid(size, color):
    bg = Image.new("RGB", size, color)
    d = ImageDraw.Draw(bg, "RGBA")
    step = 60
    for x in range(0, size[0], step):
        d.line([(x, 0), (x, size[1])], fill=(29, 27, 22, 12), width=1)
    for y in range(0, size[1], step):
        d.line([(0, y), (size[0], y)], fill=(29, 27, 22, 12), width=1)
    return bg


def sparkle(d, cx, cy, r, fill, outline):
    pts = []
    for i in range(8):
        ang = math.pi / 4 * i - math.pi / 2
        rad = r if i % 2 == 0 else r * 0.28
        pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad))
    d.polygon(pts, fill=fill, outline=outline, width=3)


def cover(char_id, bg_hex, picks, seed):
    random.seed(seed)
    W, H = 1200, 900
    bg = paper_grid((W, H), bg_hex).convert("RGBA")
    d = ImageDraw.Draw(bg, "RGBA")
    ink = (29, 27, 22, 210)
    for _ in range(7):
        x, y = random.randint(80, W - 80), random.randint(60, H - 60)
        r = random.randint(6, 13)
        d.ellipse([x - r, y - r, x + r, y + r], outline=ink, width=3)
    for _ in range(4):
        sparkle(d, random.randint(90, W - 90), random.randint(70, H - 70),
                random.randint(14, 24), (255, 253, 246, 200), ink)
    for _ in range(3):
        x, y = random.randint(90, W - 220), random.randint(80, H - 80)
        points = [(x + i * 26, y + math.sin(i * 0.7) * 10) for i in range(5)]
        d.line(points, fill=(29, 27, 22, 160), width=3, joint="curve")

    for (sticker, cx, cy, scale, angle) in picks:
        im = sticker.copy()
        target = int(W * scale)
        im.thumbnail((target, target), Image.LANCZOS)
        im = im.rotate(angle, expand=True, resample=Image.BICUBIC)
        shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
        shadow.paste((29, 27, 22, 45), (10, 14), im)
        shadow = shadow.filter(ImageFilter.GaussianBlur(10))
        bg.alpha_composite(shadow, (cx - im.width // 2 + 10, cy - im.height // 2 + 14))
        bg.alpha_composite(im, (cx - im.width // 2, cy - im.height // 2))

    bg.convert("RGB").save(OUT_COVERS / f"{char_id}.webp", "WEBP", quality=88, method=6)


def main():
    for p in (OUT_STICKERS, OUT_COVERS, OUT_VIDEO, OUT_IMG):
        p.mkdir(parents=True, exist_ok=True)

    processed = {}
    for cid, info in CHARACTERS.items():
        processed[cid] = {}
        out_dir = OUT_STICKERS / cid
        out_dir.mkdir(parents=True, exist_ok=True)
        for name, spec in info["stickers"].items():
            src = load_source(info, spec)
            out = cutout(src, out_dir / f"{name}.png")
            processed[cid][name] = out
            print("sticker", cid, name, out.size)

    cover("maodan", "#F9E5A6", [
        (processed["maodan"]["happy"], 590, 420, 0.62, -2),
        (processed["maodan"]["smug"], 280, 560, 0.30, -10),
        (processed["maodan"]["sleep"], 900, 610, 0.30, 9),
    ], 11)
    cover("mamie", "#F7D4DC", [
        (processed["mamie"]["boba"], 600, 400, 0.58, 2),
        (processed["mamie"]["full"], 900, 250, 0.30, 8),
        (processed["mamie"]["sleep"], 290, 610, 0.32, -7),
    ], 22)
    cover("potato", "#CBDDF3", [
        (processed["potato"]["angry"], 580, 400, 0.60, -3),
        (processed["potato"]["blush"], 880, 590, 0.29, 10),
        (processed["potato"]["surprised"], 280, 560, 0.30, -8),
    ], 33)

    for i in range(1, 9):
        shutil.copy2(ROOT / f"{i}.mp4", OUT_VIDEO / f"{i:02d}.mp4")

    happy = processed["maodan"]["happy"]
    canvas = Image.new("RGB", (256, 256), (251, 227, 155))
    d = ImageDraw.Draw(canvas)
    d.ellipse([20, 20, 236, 236], outline=(29, 27, 22), width=9)
    st = happy.copy()
    st.thumbnail((190, 190), Image.LANCZOS)
    canvas.paste(st, (128 - st.width // 2, 138 - st.height // 2), st)
    canvas.save(OUT_IMG / "favicon.png", optimize=True)
    print("done")


if __name__ == "__main__":
    main()
