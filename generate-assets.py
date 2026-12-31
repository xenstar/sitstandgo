"""Generate build/ assets procedurally — no Pillow dependency.

Creates:
- build/icon.png   (256x256 — used as icon source)
- build/icon-512.png (512x512 — used for macOS/Linux packaging)
- build/icon.ico   (256x256 ICO containing one PNG-encoded image — supported by Electron-builder on Windows)
- build/installer-header.bmp  (150x57 BMP, 24-bit)
- build/installer-sidebar.bmp  (164x314 BMP, 24-bit)
- assets/tray-iconTemplate.png and @2x (monochrome macOS menu-bar icons)

The icon shows a circular ring (matching the in-app progress ring) on a dark indigo background.
"""
import os
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).parent / "build"
ASSETS = Path(__file__).parent / "assets"
OUT.mkdir(exist_ok=True)
ASSETS.mkdir(exist_ok=True)

# ---- PNG generation (RGBA, no compression of pixel data beyond zlib) ----

def png_chunk(tag, data):
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

def write_png(path, width, height, rgba_rows):
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)  # 8-bit RGBA
    raw = b"".join(b"\x00" + row for row in rgba_rows)  # filter byte 0 per row
    idat = zlib.compress(raw, 9)
    data = sig + png_chunk(b"IHDR", ihdr) + png_chunk(b"IDAT", idat) + png_chunk(b"IEND", b"")
    path.write_bytes(data)

def write_ico(path, png_path):
    """Write a single-image ICO that contains the given PNG."""
    data = png_path.read_bytes()
    # ICONDIR (6) + ICONDIRENTRY (16) + image
    icondir = struct.pack("<HHH", 0, 1, 1)  # reserved, type=1 (icon), count=1
    # size, offset
    w = 0 if png_path.name.endswith("256.png") else 0  # 0 means 256
    entry = struct.pack(
        "<BBBBHHII",
        0,           # width (0 = 256)
        0,           # height (0 = 256)
        0,           # palette
        0,           # reserved
        1,           # color planes
        32,          # bits per pixel
        len(data),   # image size
        22,          # offset (sizeof ICONDIR + ICONDIRENTRY)
    )
    path.write_bytes(icondir + entry + data)

# ---- BMP generation (24-bit, bottom-up) ----

def write_bmp(path, width, height, rgb_rows):
    # rows must be bottom-up
    pad = (4 - (width * 3) % 4) % 4
    row_size = width * 3 + pad
    pixel_array_size = row_size * height
    file_size = 14 + 40 + pixel_array_size
    header = b"BM" + struct.pack("<IHHI", file_size, 0, 0, 14 + 40)
    info = struct.pack(
        "<IIIHHIIIIII",
        40, width, height, 1, 24, 0, pixel_array_size, 2835, 2835, 0, 0,
    )
    body = b""
    for row in rgb_rows:
        body += row + b"\x00" * pad
    path.write_bytes(header + info + body)

# ---- Drawing helpers ----

def make_rgba(w, h, draw):
    """Return list of bytes rows (each w*4 bytes, top-down)."""
    rows = []
    for y in range(h):
        row = bytearray()
        for x in range(w):
            r, g, b, a = draw(x, y, w, h)
            row += bytes((r, g, b, a))
        rows.append(bytes(row))
    return rows

def make_rgb(w, h, draw):
    rows = []
    for y in range(h):
        row = bytearray()
        for x in range(w):
            r, g, b = draw(x, y, w, h)
            row += bytes((r, g, b))
        rows.append(bytes(row))
    return rows

def lerp(a, b, t):
    return int(a + (b - a) * t)

# ---- Compose the brand artwork ----

BG_TOP = (26, 21, 48)        # --bg-grad-1 (dark indigo)
BG_BOTTOM = (15, 29, 58)     # --bg-grad-2
RING_BLUE = (91, 141, 239)   # --phase-sit
RING_ORANGE = (245, 165, 36)  # --phase-stand
RING_GREEN = (34, 197, 94)   # --phase-move

def gradient_bg(x, y, w, h):
    t = y / max(h - 1, 1)
    r = lerp(BG_TOP[0], BG_BOTTOM[0], t)
    g = lerp(BG_TOP[1], BG_BOTTOM[1], t)
    b = lerp(BG_TOP[2], BG_BOTTOM[2], t)
    # subtle radial highlight
    dx = (x - w / 2) / (w / 2)
    dy = (y - h * 0.25) / (h / 2)
    d = (dx * dx + dy * dy) ** 0.5
    if d < 1.0:
        fade = (1.0 - d) * 0.18
        r = min(255, int(r + 90 * fade))
        g = min(255, int(g + 90 * fade))
        b = min(255, int(b + 130 * fade))
    return (r, g, b, 255)

def icon_pixel(x, y, w, h):
    """Draw a bold ring and three phase dots that survive tray-icon sizes."""
    base = gradient_bg(x, y, w, h)
    cx, cy = (w - 1) / 2, (h - 1) / 2
    dx = x - cx
    dy = y - cy
    dist = (dx * dx + dy * dy) ** 0.5
    min_dim = min(w, h)
    r_outer = min_dim * 0.41
    ring_width = max(4.0, min_dim * 0.125)
    r_inner = r_outer - ring_width
    track_outer = r_outer + max(1.0, min_dim * 0.035)
    # subtle outer track/glow
    if r_outer < dist <= track_outer:
        return (255, 255, 255, 44)
    # ring (progress — blend 3 colors around the angle)
    if r_inner <= dist <= r_outer:
        import math
        ang = (math.atan2(dy, dx) + math.pi / 2) % (2 * math.pi)
        sector = int((ang / (2 * math.pi)) * 3) % 3
        c = (RING_BLUE, RING_ORANGE, RING_GREEN)[sector]
        return (c[0], c[1], c[2], 255)

    # three bold phase dots inside the ring
    import math
    dot_r = max(2.0, min_dim * 0.085)
    dot_orbit = min_dim * 0.14
    for idx, c in enumerate((RING_BLUE, RING_ORANGE, RING_GREEN)):
        angle = -math.pi / 2 + idx * (2 * math.pi / 3)
        px = cx + math.cos(angle) * dot_orbit
        py = cy + math.sin(angle) * dot_orbit
        if ((x - px) ** 2 + (y - py) ** 2) ** 0.5 <= dot_r:
            return (c[0], c[1], c[2], 255)
    return base

def template_pixel(x, y, w, h):
    """Monochrome macOS menu-bar template: transparent background, opaque ring/dots."""
    import math
    cx, cy = (w - 1) / 2, (h - 1) / 2
    dx = x - cx
    dy = y - cy
    dist = (dx * dx + dy * dy) ** 0.5
    min_dim = min(w, h)
    r_outer = min_dim * 0.41
    ring_width = max(4.0, min_dim * 0.125)
    r_inner = r_outer - ring_width
    track_outer = r_outer + max(1.0, min_dim * 0.035)
    if r_inner <= dist <= r_outer:
        return (0, 0, 0, 255)
    if r_outer < dist <= track_outer:
        return (0, 0, 0, 96)

    dot_r = max(2.0, min_dim * 0.085)
    dot_orbit = min_dim * 0.14
    for idx in range(3):
        angle = -math.pi / 2 + idx * (2 * math.pi / 3)
        px = cx + math.cos(angle) * dot_orbit
        py = cy + math.sin(angle) * dot_orbit
        if ((x - px) ** 2 + (y - py) ** 2) ** 0.5 <= dot_r:
            return (0, 0, 0, 255)
    return (0, 0, 0, 0)

def write_icon():
    size = 256
    rows = make_rgba(size, size, icon_pixel)
    png_path = OUT / "icon.png"
    write_png(png_path, size, size, rows)
    ico_path = OUT / "icon.ico"
    write_ico(ico_path, png_path)

    large_size = 512
    large_rows = make_rgba(large_size, large_size, icon_pixel)
    large_path = OUT / "icon-512.png"
    write_png(large_path, large_size, large_size, large_rows)

    tray_size = 32
    tray_path = ASSETS / "tray-icon.png"
    tray_rows = make_rgba(tray_size, tray_size, icon_pixel)
    write_png(tray_path, tray_size, tray_size, tray_rows)

    template_path = ASSETS / "tray-iconTemplate.png"
    write_png(template_path, 32, 32, make_rgba(32, 32, template_pixel))
    template_2x_path = ASSETS / "tray-iconTemplate@2x.png"
    write_png(template_2x_path, 64, 64, make_rgba(64, 64, template_pixel))

    print(f"  - {png_path} ({size}x{size} PNG)")
    print(f"  - {large_path} ({large_size}x{large_size} PNG)")
    print(f"  - {ico_path} (ICO)")
    print(f"  - {tray_path} ({tray_size}x{tray_size} PNG)")
    print(f"  - {template_path} (32x32 PNG)")
    print(f"  - {template_2x_path} (64x64 PNG)")

def write_installer_bitmaps():
    # Header: 150x57 (NSIS default)
    header_w, header_h = 150, 57
    header_rows = []
    for y in range(header_h):
        row = bytearray()
        t = y / header_h
        r = lerp(26, 15, t)
        g = lerp(21, 29, t)
        b = lerp(48, 58, t)
        for x in range(header_w):
            row += bytes((r, g, b))
        header_rows.append(bytes(row))
    header_bmp = OUT / "installer-header.bmp"
    # BMP rows must be bottom-up
    write_bmp(header_bmp, header_w, header_h, list(reversed(header_rows)))
    print(f"  - {header_bmp} ({header_w}x{header_h})")

    # Sidebar: 164x314 (NSIS default)
    side_w, side_h = 164, 314
    side_rows = []
    for y in range(side_h):
        row = bytearray()
        t = y / side_h
        r = lerp(42, 18, t)
        g = lerp(18, 27, t)
        b = lerp(74, 73, t)
        for x in range(side_w):
            # vertical accent ring on left
            cx, cy = side_w * 0.5, side_h * 0.32
            dx = x - cx
            dy = y - cy
            dist = (dx * dx + dy * dy) ** 0.5
            r_outer = 60
            r_inner = 52
            if r_inner <= dist <= r_outer:
                sector = int((( ( ( ( (0) ) ) ) ) ))  # placeholder
                import math
                ang = (math.atan2(dy, dx) + math.pi / 2) % (2 * math.pi)
                sector = int((ang / (2 * math.pi)) * 3) % 3
                c = (RING_BLUE, RING_ORANGE, RING_GREEN)[sector]
                row += bytes(c)
                continue
            row += bytes((r, g, b))
        side_rows.append(bytes(row))
    side_bmp = OUT / "installer-sidebar.bmp"
    write_bmp(side_bmp, side_w, side_h, list(reversed(side_rows)))
    print(f"  - {side_bmp} ({side_w}x{side_h})")

if __name__ == "__main__":
    print("Generating build assets...")
    write_icon()
    write_installer_bitmaps()
    print("Done.")
