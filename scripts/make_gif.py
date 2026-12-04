"""Y2K pixel-art GIF: an electric car charging, with a Polish ŁADUJE.PL slogan.
Usage: python3 scripts/make_gif.py public/img/laduje-y2k.gif   (needs Pillow; macOS fonts)
"""
import math, random, sys
from PIL import Image, ImageDraw, ImageFont

W, H, S = 240, 135, 2          # low-res pixel canvas, upscaled ×2
FRAMES = 36
OUT = sys.argv[1]
FONT = "/System/Library/Fonts/Supplemental/Arial Black.ttf"
PUNK, VOLT, BG = (99, 133, 150), (198, 255, 61), (11, 12, 14)
random.seed(7)
stars = [(random.randrange(W), random.randrange(0, 70), random.randrange(FRAMES)) for _ in range(28)]

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def background(d, f):
    # Y2K sky: deep purple -> cryptopunk teal
    for y in range(80):
        d.line([(0, y), (W, y)], fill=lerp((28, 10, 52), PUNK, y / 80))
    # sun with scanlines
    for y in range(28, 62):
        if y % 4 == 3 and y > 44:
            continue
        r = 22
        dy = y - 62
        if abs(dy) <= r:
            half = int(math.sqrt(r * r - dy * dy))
            d.line([(120 - half, y), (120 + half, y)], fill=lerp((255, 120, 210), (255, 220, 90), (y - 28) / 34))
    # floor with perspective grid that scrolls
    d.rectangle([0, 80, W, H], fill=(12, 8, 24))
    for i in range(-12, 13):
        d.line([(120 + i * 6, 80), (120 + i * 40, H)], fill=(120, 50, 170))
    off = (f % 6) / 6
    for k in range(8):
        t = ((k + off) / 8) ** 2
        y = int(80 + t * (H - 80))
        d.line([(0, y), (W, y)], fill=(120, 50, 170))
    d.line([(0, 80), (W, 80)], fill=(255, 120, 210))
    # twinkling stars
    for x, y, ph in stars:
        if (f + ph) % 12 < 6:
            d.point((x, y), fill=(255, 255, 255))
            if (f + ph) % 12 == 2:
                d.point([(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], fill=(200, 230, 255))

def car(d, x, y, bounce):
    y += bounce
    chrome, dark, glass = (214, 222, 230), (120, 130, 145), (70, 160, 200)
    d.polygon([(x, y + 18), (x + 6, y + 10), (x + 26, y + 4), (x + 56, y + 4), (x + 74, y + 12), (x + 86, y + 14),
               (x + 88, y + 24), (x, y + 24)], fill=chrome, outline=BG)
    d.polygon([(x + 28, y + 6), (x + 54, y + 6), (x + 68, y + 13), (x + 22, y + 13)], fill=glass, outline=BG)
    d.line([(x + 46, y + 6), (x + 46, y + 13)], fill=BG)
    d.line([(x + 4, y + 17), (x + 84, y + 17)], fill=(255, 255, 255))      # chrome highlight
    d.line([(x + 2, y + 22), (x + 86, y + 22)], fill=dark)
    d.rectangle([x + 84, y + 15, x + 87, y + 17], fill=(255, 240, 160))     # headlight
    d.rectangle([x + 1, y + 16, x + 3, y + 18], fill=(255, 60, 90))         # tail light
    d.rectangle([x + 74, y + 12, x + 78, y + 15], fill=VOLT, outline=BG)    # charge port (front, facing charger)
    for wx in (x + 16, x + 70):
        d.ellipse([wx - 8, y + 17, wx + 8, y + 33], fill=BG)
        d.ellipse([wx - 4, y + 21, wx + 4, y + 29], fill=dark)
        d.point((wx, y + 25), fill=chrome)

def charger(d, x, y, f):
    d.rectangle([x, y, x + 14, y + 44], fill=(40, 44, 52), outline=BG)
    d.rectangle([x + 3, y + 4, x + 11, y + 14], fill=PUNK)
    d.rectangle([x + 4, y + 6, x + 10, y + 12], fill=VOLT if f % 8 < 4 else (90, 120, 40))
    d.rectangle([x - 2, y + 44, x + 16, y + 47], fill=(30, 32, 38))

def cable(d, f, a, b):
    pts = [(a[0] + (b[0] - a[0]) * t / 20, a[1] + (b[1] - a[1]) * t / 20 + math.sin(t / 20 * math.pi) * 10) for t in range(21)]
    d.line(pts, fill=(170, 180, 195), width=2)
    for k in range(3):                       # energy pulses travelling to the car
        i = int((f * 1.5 + k * 7) % 21)
        px, py = pts[20 - i]
        d.rectangle([px - 1, py - 1, px + 1, py + 1], fill=VOLT)

def battery(d, x, y, pct):
    d.rectangle([x, y, x + 40, y + 14], outline=(255, 255, 255))
    d.rectangle([x + 41, y + 4, x + 43, y + 10], fill=(255, 255, 255))
    fill = int(38 * pct)
    if fill:
        d.rectangle([x + 2, y + 2, x + 1 + fill, y + 12], fill=VOLT if pct < 1 else (255, 210, 63))

def chrome_text(img, text, cx, cy, size, t):
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, size)
    l, tp, r, b = d.textbbox((0, 0), text, font=font)
    w, h = r - l, b - tp
    x, y = cx - w // 2 - l, cy - h // 2 - tp
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).text((x, y), text, font=font, fill=255)
    grad = Image.new("RGB", img.size)
    gd = ImageDraw.Draw(grad)
    for yy in range(cy - h // 2 - 2, cy + h // 2 + 3):    # chrome: light top, dark band, light bottom
        k = (yy - (cy - h / 2)) / max(h, 1)
        shine = 0.5 + 0.5 * math.sin(t * 2 * math.pi + k * 3)
        if k < 0.5:
            col = lerp((255, 255, 255), (150, 190, 215), k * 2)
        else:
            col = lerp((70, 90, 120), (230, 245, 255), (k - 0.5) * 2)
        col = lerp(col, (255, 255, 255), 0.25 * shine)
        gd.line([(0, yy), (img.size[0], yy)], fill=col)
    for dx, dy in [(-3, 0), (3, 0), (0, -3), (0, 3), (-2, -2), (2, 2), (-2, 2), (2, -2), (4, 4)]:
        d.text((x + dx, y + dy), text, font=font, fill=(40, 10, 70) if (dx, dy) == (4, 4) else BG)
    img.paste(grad, (0, 0), mask)

frames = []
for f in range(FRAMES):
    small = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(small)
    background(d, f)
    pct = min(1, f / (FRAMES - 8))
    charger(d, 196, 58, f)
    car(d, 70, 74, 1 if (f % 10 == 0 and pct < 1) else 0)
    cable(d, f, (203, 76), (146, 88))
    battery(d, 92, 56, pct)
    img = small.resize((W * S, H * S), Image.NEAREST)
    chrome_text(img, "ŁADUJE.PL", W * S // 2, 34, 46, f / FRAMES)
    dd = ImageDraw.Draw(img)
    small_font = ImageFont.truetype(FONT, 15)
    label = "NAŁADOWANE!" if pct >= 1 else f"{int(pct * 100)}%"
    if pct < 1 or f % 4 < 3:
        dd.text((W * S // 2 + 66, 127), label, font=small_font, fill=(255, 255, 255), anchor="lm", stroke_width=2, stroke_fill=BG)
    # slogan bar
    dd.rectangle([0, H * S - 34, W * S, H * S], fill=BG)
    dd.text((W * S // 2, H * S - 17), "CAŁA POLSKA NA JEDNEJ WTYCZCE ⚡".replace("⚡", ""), font=ImageFont.truetype(FONT, 17),
            fill=VOLT if f % 12 < 10 else (255, 255, 255), anchor="mm")
    frames.append(img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))

durations = [90] * FRAMES
durations[-1] = 1200
frames[0].save(OUT, save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=True, disposal=1)
print("saved", OUT)
