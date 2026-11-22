#!/usr/bin/env python3
"""Clawd pixel animations -> sprite sheets, GIFs, web assets."""
import os
import json
import math
from PIL import Image

W, H = 72, 52
FRAME_MS = {"hot": 110, "code": 110, "coffee": 120, "cat": 120}

# ---------------------------------------------------------------- palette
BG = "#191919"
BODY = "#CB7B5D"
BODY_SH = "#A86148"
BODY_DK = "#7A4B39"
CAT_MID = "#2B334A"
EYE = "#191512"
HOT = "#E0684A"
SWEAT = "#A6D6E8"
SWEAT_HI = "#DFF5FD"
SWEAT_SH = "#5D8EA1"
SUN = "#D8A243"
SUN_DIM = "#8A6530"
HEAT = "#7A5343"
HEAT_DIM = "#4C342B"

CREAM = "#EAD8BA"
CREAM_SH = "#C7AA86"
COFFEE = "#4B2F22"
STEAM = "#CFC3B6"
STEAM_HI = "#F4EDE3"

NIGHT_BG = "#141824"
NIGHT_SHADOW = "#0D1018"
MOON = "#EFE5C2"
MOON_DIM = "#CFC29C"
MOON_GLOW = "#232B3E"
STAR = "#D9D3B6"
STAR_DIM = "#2A3145"
CAT = "#0F1017"
CAT_RIM = "#5F6C8C"
CAT_EYE = "#F3C950"
CAT_EYE_HI = "#FFF3C4"
HEART = "#D9766A"

TEAL_BG = "#172A28"
TEAL_DIM = "#3B7F74"
TEAL = "#7FE0CF"
TEAL_HI = "#D6FFF6"
CODE_STR = "#D8B86A"
LAPTOP = "#2A2A2A"
LAPTOP_HI = "#3A3A3A"


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    ar, ag, ab = hex2rgb(a)
    br, bg, bb = hex2rgb(b)
    return (round(ar + (br - ar) * t), round(ag + (bg - ag) * t), round(ab + (bb - ab) * t))


def col(c):
    return c if isinstance(c, tuple) else hex2rgb(c)


class Cv:
    def __init__(self, bg=BG):
        self.g = [[None] * W for _ in range(H)]
        if bg:
            self.fill(bg)

    def fill(self, c):
        for y in range(H):
            for x in range(W):
                self.g[y][x] = col(c)

    def set(self, x, y, c):
        if 0 <= x < W and 0 <= y < H:
            self.g[y][x] = None if c is None else col(c)

    def rect(self, x, y, w, h, c):
        c = col(c)
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, c)

    def hline(self, x, y, w, c):
        self.rect(x, y, w, 1, c)

    def vline(self, x, y, h, c):
        self.rect(x, y, 1, h, c)

    def img(self, bg=None):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        p = im.load()
        for y in range(H):
            for x in range(W):
                c = self.g[y][x]
                if c is not None:
                    p[x, y] = (*c, 255)
                elif bg is not None:
                    p[x, y] = (*col(bg), 255)
        return im


# ---------------------------------------------------------------- clawd
BW, BH = 20, 15
GROUND = 47


def eyes_draw(cv, x, y, mode, blink=False):
    ey = y + 3
    lx, rx = x + 4, x + 14
    if blink or mode == "closed":
        cv.rect(lx, ey + 1, 2, 1, EYE)
        cv.rect(rx, ey + 1, 2, 1, EYE)
        return
    if mode == "happy":
        cv.rect(lx, ey + 1, 2, 1, EYE)
        cv.rect(rx, ey + 1, 2, 1, EYE)
        cv.set(lx, ey, EYE)
        cv.set(rx + 1, ey, EYE)
        return
    cv.rect(lx, ey, 2, 3, EYE)
    cv.rect(rx, ey, 2, 3, EYE)


def arms(cv, x, y, body=BODY, shade=BODY_SH):
    cv.rect(x - 4, y + 5, 4, 6, body)
    cv.hline(x - 4, y + 10, 4, shade)
    cv.rect(x + BW, y + 5, 4, 6, body)
    cv.hline(x + BW, y + 10, 4, shade)


def clawd(cv, x, y, body=BODY, shade=BODY_SH, eyes="normal", blink=False, bob=0,
          with_arms=True):
    y += bob
    cv.rect(x, y, BW, BH, body)
    cv.hline(x + 1, y + BH - 1, BW - 2, shade)
    if with_arms:
        arms(cv, x, y, body, shade)
    for lx in (1, 6, 11, 16):
        cv.rect(x + lx, y + BH, 3, 5, body)
        cv.hline(x + lx, y + BH + 4, 3, shade)
    eyes_draw(cv, x, y, eyes, blink)


def shadow(cv, cx, y, w, c):
    cv.hline(cx - w // 2, y, w, c)
    cv.hline(cx - w // 2 + 3, y + 1, w - 6, c)


# ---------------------------------------------------------------- props
def draw_sun(cv, x, y, t):
    # x,y = top-left of 9x9 disc
    for yy in range(9):
        for xx in range(9):
            if (xx - 4) ** 2 + (yy - 4) ** 2 <= 18:
                cv.set(x + xx, y + yy, SUN)
    for dx, dy in ((3, 3), (6, 2), (5, 6), (2, 6)):
        cv.set(x + dx, y + dy, SUN_DIM)
    cv.set(x + 3, y + 3, SUN_DIM)
    # rays: four dashed spokes, alternate length per frame
    L = 5 if t % 2 == 0 else 4
    for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
        cx = x + 4 + dx * (L + 1)
        cy = y + 4 + dy * (L + 1)
        cv.set(cx, cy, SUN_DIM)
        cv.set(x + 4 + dx * (L + 3), y + 4 + dy * (L + 3), SUN_DIM)
    for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        cv.set(x + 4 + dx * (L + 1), y + 4 + dy * (L + 1), SUN_DIM)


def draw_heat(cv, x, y, t):
    for w in range(3):
        cx = x + w * 7
        for k in range(12):
            yy = y - k
            off = 1 if ((k // 2 + t + w) % 4 < 2) else 0
            if k % 5 == 4:
                continue
            c = HEAT if k < 6 else HEAT_DIM
            cv.set(cx + off, yy, c)
            if k < 2:
                cv.set(cx + off + 1, yy, HEAT)
    # faint short wisps higher up
    if t % 2 == 0:
        cv.rect(x + 2, y - 13, 2, 1, HEAT_DIM)
        cv.rect(x + 9, y - 15, 2, 1, HEAT_DIM)
        cv.rect(x + 16, y - 14, 2, 1, HEAT_DIM)


def draw_drop(cv, x, y, shine=True):
    cv.set(x, y + 2, SWEAT_SH)
    cv.set(x + 1, y + 2, SWEAT)
    cv.set(x, y + 1, SWEAT)
    cv.set(x + 1, y + 1, SWEAT_HI if shine else SWEAT)
    cv.set(x, y, SWEAT_SH)


def draw_moon(cv, x, y):
    # 15x15 moon incl. glow
    for yy in range(15):
        for xx in range(15):
            d = (xx - 7) ** 2 + (yy - 7) ** 2
            if d <= 30:
                cv.set(x + xx, y + yy, MOON)
    # soft glow ring (pixels outside disc)
    for yy in range(15):
        for xx in range(15):
            d = (xx - 7) ** 2 + (yy - 7) ** 2
            if 31 <= d <= 44:
                cv.set(x + xx, y + yy, MOON_GLOW)
    for dx, dy in ((4, 5), (8, 3), (7, 8), (3, 9), (9, 10), (5, 2)):
        cv.set(x + dx, y + dy, MOON_DIM)
    cv.set(x + 4, y + 5, MOON_DIM)
    cv.set(x + 8, y + 3, MOON_DIM)


def draw_heart(cv, x, y, c=HEART):
    for dx, dy in ((1, 0), (3, 0), (0, 1), (1, 1), (2, 1), (3, 1), (4, 1), (1, 2), (2, 2), (3, 2), (2, 3)):
        cv.set(x + dx, y + dy, c)


def draw_cat(cv, x, y, frame, blink=False):
    """x,y = head top-left (9 wide, 7 tall). Ears 2px above, body right, bottom on GROUND."""
    C, R, M = CAT, CAT_RIM, CAT_MID
    sway = 1 if (frame // 3) % 2 else 0
    # tail (upright, curling tip)
    cv.rect(x + 14, y + 7, 2, 2, C)
    cv.rect(x + 15, y + 2 + sway, 2, 6, C)
    cv.rect(x + 16, y + 1 + sway, 2, 3, C)
    cv.set(x + 17, y + 1 + sway, R)
    cv.set(x + 16, y + 1 + sway, R)
    cv.set(x + 16, y + 2 + sway, R)
    # body
    cv.rect(x + 6, y + 5, 10, 7, C)
    cv.rect(x + 7, y + 3, 8, 2, C)
    cv.rect(x + 9, y + 2, 5, 1, C)
    # chest
    cv.rect(x + 2, y + 8, 5, 4, C)
    cv.rect(x + 1, y + 9, 2, 3, C)
    # head
    cv.rect(x, y + 1, 9, 5, C)
    cv.rect(x + 1, y, 7, 1, C)
    cv.rect(x + 1, y + 6, 8, 1, C)
    # ears
    cv.rect(x, y - 2, 2, 2, C)
    cv.rect(x + 7, y - 2, 2, 2, C)
    # moon rim light
    for i in range(5):
        cv.set(x + 9 + i, y + 2, R)
    for i in range(8):
        cv.set(x + 7 + i, y + 3, R)
    cv.vline(x + 15, y + 4, 4, R)
    cv.set(x + 16, y + 1 + sway, R)
    cv.set(x + 17, y + 1 + sway, R)
    for i in range(7):
        cv.set(x + 1 + i, y, R)
    cv.vline(x + 8, y + 1, 5, R)
    cv.set(x, y - 2, R)
    cv.set(x + 8, y - 2, R)
    # dappled moon patch
    cv.rect(x + 11, y + 4, 3, 1, M)
    cv.rect(x + 12, y + 6, 2, 2, M)
    # eyes
    if blink:
        cv.rect(x + 2, y + 2, 2, 1, CAT_EYE)
        cv.rect(x + 6, y + 2, 2, 1, CAT_EYE)
    else:
        cv.rect(x + 2, y + 1, 2, 2, CAT_EYE)
        cv.rect(x + 6, y + 1, 2, 2, CAT_EYE)
        cv.set(x + 2, y + 1, CAT_EYE_HI)
        cv.set(x + 6, y + 1, CAT_EYE_HI)
    # nose + mouth
    cv.set(x + 4, y + 4, "#B06A6A")
    cv.set(x + 3, y + 5, "#5B3A3A")
    cv.set(x + 4, y + 5, "#5B3A3A")
    # whiskers
    cv.set(x - 2, y + 2, "#39415A")
    cv.set(x - 1, y + 2, "#39415A")
    cv.set(x - 2, y + 4, "#39415A")
    # paws
    cv.rect(x + 1, y + 9, 2, 2, C)
    cv.rect(x + 4, y + 10, 2, 1, C)
    cv.set(x + 1, y + 10, R)


def draw_laptop(cv, x, y, frame):
    sw, sh = 22, 10
    # glow + screen
    cv.rect(x - 1, y - 1, sw + 2, sh + 2, "#243833")
    cv.rect(x, y, sw, sh, TEAL_BG)
    lines = [(2, 8, 0), (4, 14, 2), (6, 10, 0), (8, 16, 3)]
    for idx, (ly, lw, indent) in enumerate(lines):
        bright = (idx + frame // 2) % 4 == 0
        c = TEAL_HI if bright else (TEAL if idx % 2 == 0 else TEAL_DIM)
        cv.rect(x + 1 + indent, y + ly, lw - indent, 1, c)
        if idx == 1:
            cv.rect(x + 1 + indent + 3, y + ly, max(2, lw - 9), 1, CODE_STR)
    if frame % 2 == 0:
        cv.rect(x + 18, y + 8, 2, 1, TEAL_HI)
    # base + keys
    cv.rect(x - 3, y + sh, sw + 6, 3, LAPTOP_HI)
    cv.hline(x - 2, y + sh, sw + 4, "#4A4A4A")
    for kx in range(1, sw + 3, 3):
        cv.set(x - 3 + kx, y + sh + 1, "#4A4A4A")
    for kx in range(2, sw + 2, 4):
        cv.set(x - 3 + kx, y + sh + 2, "#333333")
    cv.hline(x - 3, y + sh + 2, sw + 6, LAPTOP)


def draw_typing_arms(cv, x, y, frame):
    body, shade = BODY, BODY_SH
    ldy = 0 if frame % 2 == 0 else 1
    rdy = 1 - ldy
    # left: shoulder, forearm, tapping hand
    cv.rect(x - 4, y + 5, 4, 7, body)
    cv.rect(x - 3, y + 12, 4, 2, body)
    cv.rect(x - 2, y + 14, 4, 2 + ldy, body)
    cv.hline(x - 4, y + 11, 4, shade)
    cv.hline(x - 2, y + 14 + ldy, 4, shade)
    # right
    cv.rect(x + BW, y + 5, 4, 7, body)
    cv.rect(x + BW - 1, y + 12, 4, 2, body)
    cv.rect(x + BW - 1, y + 14, 4, 2 + rdy, body)
    cv.hline(x + BW, y + 11, 4, shade)
    cv.hline(x + BW - 1, y + 14 + rdy, 4, shade)


def draw_mug(cv, x, y, bg):
    """14x7 mug, x,y = rim top-left, bottom lands on GROUND."""
    hole = bg
    cv.rect(x, y, 14, 7, CREAM)
    cv.rect(x + 2, y, 10, 2, COFFEE)
    cv.hline(x + 3, y, 4, "#7A4F39")
    cv.vline(x, y + 1, 5, CREAM_SH)
    cv.vline(x + 13, y + 1, 5, CREAM_SH)
    cv.hline(x + 1, y + 6, 12, CREAM_SH)
    cv.set(x + 1, y, CREAM)
    cv.set(x + 12, y, CREAM)
    # handle with a hole
    cv.rect(x + 14, y + 1, 3, 1, CREAM)
    cv.rect(x + 16, y + 2, 1, 3, CREAM)
    cv.rect(x + 14, y + 4, 3, 1, CREAM)
    for yy in range(y + 2, y + 4):
        for xx in range(x + 14, x + 16):
            cv.set(xx, yy, hole)
    cv.set(x + 16, y + 5, CREAM_SH)


def draw_steam(cv, x, y, t, h=11):
    for k in range(h):
        yy = y - k
        off = 1 if ((k // 3 + t) % 2) else 0
        if k % 4 == 3:
            continue
        c = STEAM_HI if k >= h - 4 else STEAM
        cv.set(x + off, yy, c)
        if k < 3:
            cv.set(x + off + 1, yy, c)


# ---------------------------------------------------------------- scenes
def scene_hot(i, n=10, bg=BG):
    cv = Cv(bg)
    draw_sun(cv, 5, 4, i)
    draw_heat(cv, 27, 26, i)
    shadow(cv, 32, GROUND + 1, 32, "#111111" if bg else "#141414")
    # smooth overheat pulse
    t = 0.12 + 0.68 * (0.5 - 0.5 * math.cos(2 * math.pi * (i % n) / n))
    body = mix(BODY, HOT, t)
    shade = mix(BODY_SH, HOT, t * 0.65)
    eyes = "closed" if t > 0.55 else "normal"
    bob = 1 if i in (2, 3, 8, 9) else 0
    clawd(cv, 22, 28, body=body, shade=shade, eyes=eyes, bob=bob, with_arms=False)
    # left arm static
    cv.rect(18, 33 + bob, 4, 6, body)
    cv.hline(18, 38 + bob, 4, shade)
    # right arm fans: alternates raised/side
    fan_up = (i // 2) % 2 == 0
    if fan_up:
        cv.rect(42, 30 + bob, 4, 6, body)
        cv.rect(42, 27 + bob, 4, 3, body)   # hand lifted
        cv.hline(42, 29 + bob, 4, shade)
        cv.hline(42, 32 + bob, 4, shade)
    else:
        cv.rect(42, 33 + bob, 4, 6, body)
        cv.hline(42, 38 + bob, 4, shade)
    # cheeks flush when hottest
    if t > 0.5:
        cv.rect(23, 33 + bob, 2, 1, "#E3826A")
        cv.rect(39, 33 + bob, 2, 1, "#E3826A")
    # sweat drops arc off both sides
    phase = i % n
    if phase <= 3:
        draw_drop(cv, 16 - phase, 32 - phase * 2)
        if phase >= 1:
            cv.set(17, 33 - phase * 2 + 1, SWEAT_SH)
    if 4 <= phase <= 7:
        j = phase - 4
        draw_drop(cv, 45 + j, 30 - j * 2)
        if j >= 1:
            cv.set(44, 31 - j * 2 + 1, SWEAT_SH)
    # forehead drip
    if t > 0.6:
        dy = min(phase - 4, 4) if phase >= 4 else 0
        cv.set(43, 30 + dy, SWEAT_HI)
        cv.set(43, 31 + dy, SWEAT)
    return cv.img(bg)


def scene_code(i, n=8, bg=BG):
    cv = Cv(bg)
    shadow(cv, 34, GROUND + 1, 34, "#111111" if bg else "#141414")
    clawd(cv, 22, 28, eyes="normal", blink=(i == 5), with_arms=False)
    draw_laptop(cv, 25, 35, i)
    draw_typing_arms(cv, 22, 28, i)
    if 2 <= i <= 4:
        gy = 29 - (i - 2)
        cv.set(48, gy, TEAL_HI); cv.set(47, gy + 1, TEAL); cv.set(48, gy + 2, TEAL_HI)
        cv.set(52, gy, TEAL_HI); cv.set(53, gy + 1, TEAL); cv.set(52, gy + 2, TEAL_HI)
    return cv.img(bg)


def scene_coffee(i, n=8, bg=BG):
    cv = Cv(bg)
    shadow(cv, 32, GROUND + 1, 36, "#111111" if bg else "#141414")
    bob = 1 if i in (3, 4) else 0
    eyes = "happy" if i not in (2, 6) else "normal"
    clawd(cv, 22, 28, eyes=eyes, bob=bob, with_arms=False)
    # left arm at side
    cv.rect(18, 33 + bob, 4, 6, BODY)
    cv.hline(18, 38 + bob, 4, BODY_SH)
    # right arm held out toward the mug
    cv.rect(42, 33 + bob, 4, 6, BODY)
    cv.hline(42, 38 + bob, 4, BODY_SH)
    cv.rect(44, 37 + bob, 2, 3, BODY)
    # mug held in the right hand
    mxs, mys = 46, 36 + bob
    draw_mug(cv, mxs, mys, bg)
    cv.rect(45, 37 + bob, 3, 2, BODY)
    cv.hline(45, 38 + bob, 2, BODY_SH)
    # steam rising beside the head
    draw_steam(cv, 49, mys - 1, i, 9)
    draw_steam(cv, 55, mys - 1, i + 3, 7)
    # little heart now and then
    if i in (3, 4, 5):
        draw_heart(cv, 58, 30 - (i - 3) * 2)
    return cv.img(bg)


def scene_cat(i, n=12, bg=NIGHT_BG):
    cv = Cv(bg)
    for sx, sy, ph in ((9, 7, 0), (22, 4, 1), (35, 9, 2), (43, 3, 0),
                       (16, 15, 1), (30, 14, 3), (63, 20, 1), (8, 22, 2)):
        on = ((i + ph) % 4) < 2
        cv.set(sx, sy, STAR if on else STAR_DIM)
    draw_moon(cv, 53, 3)
    shadow(cv, 30, GROUND + 1, 30, NIGHT_SHADOW)
    shadow(cv, 54, GROUND + 1, 22, NIGHT_SHADOW)
    eyes = "closed" if i % 6 < 3 else "happy"
    clawd(cv, 20, 28, eyes=eyes, with_arms=False)
    # left arm
    cv.rect(16, 33, 4, 6, BODY)
    cv.hline(16, 38, 4, BODY_SH)
    # cat nestled against clawd
    draw_cat(cv, 44, 36, i, blink=(i in (4, 5)))
    if i in (7, 8, 9):
        draw_heart(cv, 56, 29 - (i - 7))
    # right arm + petting paw
    stroke = 0 if (i // 3) % 2 == 0 else 1
    cv.rect(40, 33, 4, 6, BODY)
    cv.hline(40, 38, 4, BODY_SH)
    cv.rect(43, 36 - stroke, 3, 3, BODY)
    cv.set(43, 38 - stroke, BODY_SH)
    cv.set(45, 38 - stroke, BODY_SH)
    return cv.img(bg)


SCENES = {
    "hot": (scene_hot, 10),
    "code": (scene_code, 8),
    "coffee": (scene_coffee, 8),
    "cat": (scene_cat, 12),
}


def render(name, i, n, transparent=False):
    fn, _ = SCENES[name]
    bg = None if transparent else (NIGHT_BG if name == "cat" else BG)
    return fn(i, n, bg)


def save_all():
    os.makedirs("assets", exist_ok=True)
    meta = {}
    for name, (fn, n) in SCENES.items():
        frames = [render(name, i, n) for i in range(n)]
        sheet = Image.new("RGBA", (W * n, H))
        for i, f in enumerate(frames):
            sheet.paste(f, (i * W, 0))
        sheet.save(f"assets/clawd-{name}.png")
        ts = Image.new("RGBA", (W * n, H), (0, 0, 0, 0))
        for i in range(n):
            ts.paste(render(name, i, n, transparent=True), (i * W, 0))
        ts.save(f"assets/clawd-{name}-transparent.png")
        big = [f.resize((W * 4, H * 4), Image.NEAREST).convert("RGB") for f in frames]
        big[0].save(f"assets/clawd-{name}.gif", save_all=True, append_images=big[1:],
                    duration=FRAME_MS[name], loop=0, optimize=False, disposal=2)
        meta[name] = {"frames": n, "frameMs": FRAME_MS[name], "width": W, "height": H}
    base = Cv(BG)
    clawd(base, 26, 28)
    base.img().save("assets/clawd.png")
    st = Cv(None)
    clawd(st, 26, 28)
    st.img().save("assets/clawd-transparent.png")
    meta["base"] = {"frames": 1, "width": W, "height": H}
    with open("assets/clawd.json", "w") as f:
        json.dump(meta, f, indent=2)

    # contact sheet
    scale = 4
    pad = 6
    fw, fh = W * scale, H * scale
    rows = []
    for name, (fn, n) in SCENES.items():
        row = Image.new("RGBA", (fw * 6 + pad * 7, fh + pad * 2), hex2rgb("#0B0B0B") + (255,))
        scene_bg = hex2rgb(NIGHT_BG if name == "cat" else BG) + (255,)
        for k in range(6):
            idx = int(k * n / 6)
            cell = Image.new("RGBA", (fw, fh), scene_bg)
            cell.alpha_composite(render(name, idx, n).resize((fw, fh), Image.NEAREST))
            row.paste(cell, (pad + k * (fw + pad), pad))
        rows.append(row)
    cw = max(r.width for r in rows)
    contact = Image.new("RGBA", (cw, sum(r.height for r in rows)), hex2rgb("#0B0B0B") + (255,))
    yy = 0
    for r in rows:
        contact.paste(r, (0, yy))
        yy += r.height
    contact.save("contact.png")


if __name__ == "__main__":
    save_all()
    print("done")
