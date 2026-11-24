#!/usr/bin/env python3
"""Clawd pixel animations -> sprite sheets, GIFs, web assets."""
import os
import json
import math
from PIL import Image

W, H = 72, 52
FRAME_MS = {
    "hot": 110, "code": 110, "coffee": 120, "cat": 120,
    "wave": 140, "cheer": 110, "think": 180, "sleepy": 200, "idle": 250,
    "pizza": 130, "burger": 130, "rice": 130, "rub": 120,
}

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

# 表情 / 对话气泡
BUBBLE = "#F6EFE3"
BUBBLE_SH = "#D8CAB6"
QINK = "#4A3B33"
SPARK = "#F6D36B"
SPARK_DIM = "#B08E45"
BLUSH = "#E3826A"

# 食物：披萨
CRUST = "#D9A24E"
CRUST_DK = "#A8722F"
CHEESE = "#F2C14E"
SAUCE = "#C1543C"
PEPPER = "#A8402F"
# 食物：汉堡
BUN = "#E2A85C"
BUN_HI = "#F0C384"
BUN_DK = "#B87A3A"
LETTUCE = "#7FB069"
PATTY = "#7A4A34"
# 食物：炒饭
BOWL = "#EAD8BA"
BOWL_SH = "#C7AA86"
RICE = "#F4EAD7"
RICE_SH = "#D9CBB3"
SCALLION = "#6FA05A"
CRUMB = "#C98F52"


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
    if mode == "half":
        # 上眼皮压下来，只露一条 2px 高的惺忪眼缝
        cv.rect(lx, ey + 1, 2, 2, EYE)
        cv.rect(rx, ey + 1, 2, 2, EYE)
        return
    if mode == "up":
        # 眼珠上移，看向右上方
        cv.rect(lx + 1, ey, 2, 2, EYE)
        cv.rect(rx + 1, ey, 2, 2, EYE)
        return
    if mode == "dazed":
        # 困到失焦：瞳孔缩成两点，位置略低
        cv.rect(lx, ey + 2, 2, 2, EYE)
        cv.rect(rx, ey + 2, 2, 2, EYE)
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
    """18x7 屏幕 + 宽键盘，位置比旧版更低更小，给头和上半身留空间。"""
    sw, sh = 18, 7
    # 屏幕外框与冷光
    cv.rect(x - 1, y - 1, sw + 2, sh + 2, "#243833")
    cv.rect(x, y, sw, sh, TEAL_BG)
    lines = [(1, 9, 0), (2, 13, 2), (4, 9, 0), (5, 15, 3)]
    for idx, (ly, lw, indent) in enumerate(lines):
        bright = (idx + frame // 2) % 4 == 0
        c = TEAL_HI if bright else (TEAL if idx % 2 == 0 else TEAL_DIM)
        cv.rect(x + 1 + indent, y + ly, lw, 1, c)
        if idx == 1:
            cv.rect(x + 4 + indent, y + ly, 4, 1, CODE_STR)
    if frame % 2 == 0:
        cv.rect(x + sw - 3, y + sh - 2, 2, 1, TEAL_HI)
    # 键盘底座：贴着地面，盖住腿
    cv.rect(x - 3, y + sh, sw + 6, 4, LAPTOP_HI)
    cv.hline(x - 2, y + sh, sw + 4, "#4A4A4A")
    for kx in range(1, sw + 3, 3):
        cv.set(x - 3 + kx, y + sh + 1, "#4A4A4A")
    for kx in range(2, sw + 2, 4):
        cv.set(x - 3 + kx, y + sh + 2, "#333333")
    cv.hline(x - 3, y + sh + 3, sw + 6, LAPTOP)


def draw_typing_back(cv, x, y, frame):
    """肩膀和前臂画在笔记本后面。"""
    body, shade = BODY, BODY_SH
    cv.rect(x - 4, y + 5, 4, 4, body)
    cv.hline(x - 4, y + 8, 4, shade)
    cv.rect(x - 3, y + 9, 4, 4, body)
    cv.hline(x - 3, y + 12, 4, shade)
    cv.rect(x + BW, y + 5, 4, 4, body)
    cv.hline(x + BW, y + 8, 4, shade)
    cv.rect(x + BW - 1, y + 9, 4, 4, body)
    cv.hline(x + BW - 1, y + 12, 4, shade)


def draw_typing_hands(cv, x, y, frame):
    """手画在笔记本前面，落在键盘上，交替敲击。"""
    body, shade = BODY, BODY_SH
    ldy = 0 if frame % 2 == 0 else 1
    rdy = 1 - ldy
    cv.rect(x - 1, y + 14 + ldy, 4, 2, body)
    cv.hline(x - 1, y + 15 + ldy, 4, shade)
    cv.rect(x + BW - 3, y + 14 + rdy, 4, 2, body)
    cv.hline(x + BW - 3, y + 15 + rdy, 4, shade)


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
    shadow(cv, 36, GROUND + 1, 34, "#111111" if bg else "#141414")
    clawd(cv, 26, 28, eyes="normal", blink=(i == 5), with_arms=False)
    draw_typing_back(cv, 26, 28, i)
    draw_laptop(cv, 27, 37, i)
    draw_typing_hands(cv, 26, 28, i)
    if 2 <= i <= 4:
        gy = 30 - (i - 2)
        cv.set(50, gy, TEAL_HI); cv.set(49, gy + 1, TEAL); cv.set(50, gy + 2, TEAL_HI)
        cv.set(54, gy, TEAL_HI); cv.set(55, gy + 1, TEAL); cv.set(54, gy + 2, TEAL_HI)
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


# ---------------------------------------------------------------- new scenes
GROUND_SH = "#111111"


def ground(cv, bg, w=36):
    shadow(cv, 36, GROUND + 1, w, GROUND_SH if bg else "#141414")


def draw_z(cv, x, y, c):
    rows = ["1111", "..1.", ".1..", "1...", "1111"]
    for yy, row in enumerate(rows):
        for xx, ch in enumerate(row):
            if ch == "1":
                cv.set(x + xx, y + yy, c)


def draw_spark(cv, x, y, c=SPARK):
    cv.set(x, y, c)
    cv.set(x - 1, y, c); cv.set(x + 1, y, c)
    cv.set(x, y - 1, c); cv.set(x, y + 1, c)


def draw_bubble(cv, x, y, dart=0):
    """18x15 的思考气泡，dart 让里面的问号上下浮动。"""
    cv.rect(x + 1, y, 16, 1, BUBBLE)
    cv.rect(x, y + 1, 18, 13, BUBBLE)
    cv.rect(x + 1, y + 14, 16, 1, BUBBLE)
    # 右下角做一点厚度，避免像贴纸
    cv.hline(x + 2, y + 15, 14, BUBBLE_SH)
    cv.vline(x + 18, y + 2, 12, BUBBLE_SH)
    cv.set(x + 1, y + 14, BUBBLE_SH)
    # 问号 5x7
    qx, qy = x + 6, y + 4 + dart
    for px, py in ((1, 0), (2, 0), (3, 0), (0, 1), (4, 1), (4, 2), (4, 3),
                   (3, 4), (2, 5), (2, 6)):
        cv.set(qx + px, qy + py, QINK)
    # 小尾巴：两颗逐渐缩小的气泡
    cv.rect(x - 3, y + 15, 3, 3, BUBBLE)
    cv.set(x - 2, y + 18, BUBBLE)
    cv.set(x - 1, y + 18, BUBBLE)
    cv.set(x - 1, y + 15, BUBBLE_SH)
    cv.set(x - 3, y + 17, BUBBLE_SH)


def draw_pizza(cv, x, y, bite=0, bg=BG):
    # 10x10 的三角披萨，尖端朝下
    for row in range(10):
        w = 10 - row
        xx = x + row // 2
        for cix in range(w):
            cv.set(xx + cix, y + row, CHEESE)
        cv.set(xx, y + row, CRUST_DK)
        cv.set(xx + w - 1, y + row, CRUST_DK)
    cv.hline(x, y, 10, CRUST)
    cv.hline(x, y + 1, 8, SAUCE)
    for px, py in ((3, 2), (5, 4), (2, 5)):
        cv.rect(x + px, y + py, 2, 2, PEPPER)
    if bite:
        food_bite(cv, x + 1, y + 2 + bite, bite + 1, bg)


def draw_burger(cv, x, y, bite=0, bg=BG):
    # 12x9
    cv.rect(x + 3, y, 6, 1, BUN_HI)
    cv.rect(x + 1, y + 1, 10, 1, BUN_HI)
    cv.rect(x, y + 2, 12, 1, BUN)
    cv.hline(x + 1, y + 1, 10, BUN)
    for sx in (3, 8):
        cv.set(x + sx, y + 1, BUN_HI)
    cv.hline(x, y + 3, 12, LETTUCE)
    cv.set(x + 1, y + 4, LETTUCE)
    cv.set(x + 10, y + 4, LETTUCE)
    cv.hline(x, y + 4, 12, CHEESE)
    cv.set(x + 2, y + 5, CHEESE)
    cv.rect(x, y + 5, 12, 2, PATTY)
    cv.hline(x, y + 6, 12, "#623A28")
    cv.rect(x, y + 7, 12, 1, BUN)
    cv.rect(x + 1, y + 8, 10, 1, BUN_DK)
    if bite:
        food_bite(cv, x + 1, y + 3 + bite, bite + 1, bg)


def draw_rice_bowl(cv, x, y, bite=0, bg=BG):
    # 14x8：上半碗炒饭，下半碗
    cv.rect(x + 2, y, 10, 1, RICE)
    cv.rect(x + 1, y + 1, 12, 2, RICE)
    for rx, ry in ((4, 1), (8, 2), (10, 1), (5, 2)):
        cv.set(x + rx, y + ry, RICE_SH)
    for sx in (3, 7, 11):
        cv.set(x + sx, y, SCALLION)
    cv.set(x + 6, y + 1, SCALLION)
    cv.rect(x, y + 3, 14, 3, BOWL)
    cv.hline(x, y + 3, 14, BOWL_SH)
    cv.hline(x + 1, y + 5, 12, BOWL_SH)
    cv.vline(x, y + 4, 1, BOWL_SH)
    cv.vline(x + 13, y + 4, 1, BOWL_SH)
    cv.rect(x + 4, y + 6, 6, 1, BOWL_SH)
    cv.rect(x + 5, y + 7, 4, 1, BOWL_SH)
    if bite:
        food_bite(cv, x + 1, y + 1 + bite, bite, bg)


def food_bite(cv, cx, cy, r, bg):
    for yy in range(cy - r, cy + r + 1):
        for xx in range(cx - r, cx + r + 1):
            if (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r + 1:
                cv.set(xx, yy, bg)


def side_arm(cv, x, y, bob=0):
    """身体左侧放下去的短手臂（4x4，和官方一样是短方块）。"""
    cv.rect(x - 4, y + 5 + bob, 4, 4, BODY)
    cv.hline(x - 4, y + 8 + bob, 4, BODY_SH)


def arm_nub(cv, x, y, side, dy=5, dx=0, h=4, bg=None, notch=False):
    """侧面短手臂：不拉长，只整体上移/左右摆动。"""
    ax = x - 4 + dx if side < 0 else x + BW + dx
    ay = y + dy
    cv.rect(ax, ay, 4, h, BODY)
    cv.hline(ax, ay + h - 1, 4, BODY_SH)
    if notch and bg is not None:
        cv.set(ax + 1, ay, bg)
        cv.set(ax + 3, ay, bg)
    return ax


def clawd_stretch(cv, x, y, eyes="normal", blink=False, stretch=0, legs=5):
    """身体纵向拉伸（+1/+2）或挤压（-1），脚底位置由调用方对齐地面。"""
    bh = BH + stretch
    cv.rect(x, y, BW, bh, BODY)
    cv.hline(x + 1, y + bh - 1, BW - 2, BODY_SH)
    for lx in (1, 6, 11, 16):
        cv.rect(x + lx, y + bh, 3, legs, BODY)
        cv.hline(x + lx, y + bh + legs - 1, 3, BODY_SH)
    eyes_draw(cv, x, y, eyes, blink)


def scene_wave(i, n=6, bg=BG):
    cv = Cv(bg)
    ground(cv, bg)
    stretch = [0, 1, 2, 2, 2, 0][i]
    y = 28 - stretch
    eyes = "happy" if 2 <= i <= 4 else "normal"
    clawd_stretch(cv, 26, y, eyes=eyes, blink=(i == 5), stretch=stretch)
    arm_nub(cv, 26, y, -1, dy=5)
    if i in (2, 3, 4):
        # 短手臂抬到脸侧，左右摆两格，身体同时向上拉伸
        dx = 1 if i == 2 else (0 if i == 3 else -1)
        arm_nub(cv, 26, y, +1, dy=0, dx=dx, bg=bg, notch=True)
        if i == 3:
            draw_heart(cv, 53, 22, HEART)
        if i == 4:
            draw_spark(cv, 42, 21)
    else:
        arm_nub(cv, 26, y, +1, dy=5)
    return cv.img(bg)


def scene_cheer(i, n=8, bg=BG):
    cv = Cv(bg)
    hop, stretch, legs = [
        (0, 0, 5), (-3, 1, 5), (-6, 2, 4), (-9, 2, 4),
        (-9, 2, 4), (-6, 1, 4), (-3, 0, 5), (2, -1, 4),
    ][i]
    y = 28 + hop
    air = hop < 0
    eyes = "happy" if air else "normal"
    clawd_stretch(cv, 26, y, eyes=eyes, stretch=stretch, legs=legs)
    dy = 1 if air else 5
    arm_nub(cv, 26, y, -1, dy=dy, bg=bg, notch=air)
    arm_nub(cv, 26, y, +1, dy=dy, bg=bg, notch=air)
    if air:
        draw_spark(cv, 14, 24, SPARK if i % 2 else SPARK_DIM)
        draw_spark(cv, 58, 21, SPARK if i % 2 == 0 else SPARK_DIM)
        draw_spark(cv, 11, 36, SPARK_DIM if i % 2 else SPARK)
        draw_spark(cv, 61, 34, SPARK_DIM if i % 2 == 0 else SPARK)
        cv.set(20, 15 + (i % 3), HEART)
        cv.set(52, 14 + (i % 2), CRUST)
        cv.set(48, 18, LETTUCE)
        cv.set(24, 19, SWEAT)
    return cv.img(bg)


def scene_think(i, n=6, bg=BG):
    cv = Cv(bg)
    ground(cv, bg, 34)
    bob = 0 if i in (1, 2) else 1
    clawd_stretch(cv, 26, 28, eyes="up", blink=(i == 4))
    arm_nub(cv, 26, 28, -1, dy=5)
    arm_nub(cv, 26, 28, +1, dy=4)
    # 下巴上的小手，只露出手背，不画长前臂
    hx = 41 if i in (1, 2) else 42
    cv.rect(hx, 39 + bob, 4, 3, BODY_DK)
    cv.rect(hx + 1, 40 + bob, 2, 1, BODY_SH)
    # 眉毛
    cv.hline(30, 30, 2, BODY_DK)
    cv.hline(40, 30 + (1 if i in (1, 2) else 0), 2, BODY_DK)
    draw_bubble(cv, 48, 3, dart=-1 if i in (0, 3) else (1 if i in (2, 5) else 0))
    return cv.img(bg)


def scene_eat(i, n=8, bg=BG, kind="pizza", food=None):
    cv = Cv(bg)
    ground(cv, bg, 34)
    bob = 1 if i in (3, 4) else 0
    stretch = 1 if i in (3, 4) else 0
    y = 28 - stretch + bob
    clawd_stretch(cv, 26, y, eyes="happy", stretch=stretch)
    side_arm(cv, 26, y)
    arm_nub(cv, 26, y, +1, dy=5)
    bite = 0 if i < 2 else (1 if i < 4 else (2 if i < 6 else 3))
    fx, fy = 48, 33 + bob
    if food == "pizza":
        draw_pizza(cv, fx, fy, bite, bg)
    elif food == "burger":
        draw_burger(cv, fx - 1, fy + 1, bite, bg)
    else:
        draw_rice_bowl(cv, fx - 1, fy + 2, bite, bg)
        draw_steam(cv, fx + 5, fy + 1, i, 5)
    # 扶着食物的小手
    cv.rect(47, 41 + bob, 4, 2, BODY_SH)
    cv.set(47, 41 + bob, BODY)
    cv.set(50, 41 + bob, BODY)
    if bite and i % 2 == 0:
        cv.set(45, 42 + (i % 3), CRUMB)
        cv.set(43, 44, CRUMB)
    if bite >= 2:
        cv.set(44, 31 + bob, BLUSH)
    return cv.img(bg)


def scene_pizza(i, n=8, bg=BG):
    return scene_eat(i, n, bg, "pizza", "pizza")


def scene_burger(i, n=8, bg=BG):
    return scene_eat(i, n, bg, "burger", "burger")


def scene_rice(i, n=8, bg=BG):
    return scene_eat(i, n, bg, "rice", "rice")


def scene_rub(i, n=6, bg=BG):
    cv = Cv(bg)
    ground(cv, bg, 34)
    stretch = 1 if i in (2, 3) else 0
    y = 28 - stretch
    clawd_stretch(cv, 26, y, eyes="closed", stretch=stretch)
    arm_nub(cv, 26, y, -1, dy=4)
    arm_nub(cv, 26, y, +1, dy=4)
    # 两只小手直接按在眼睛上，小范围画圈
    off = [(0, 0), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0)][i % 6]
    dx, dy = off
    for hx in (28 + dx, 37 - dx):
        hy = y + 3 + dy
        cv.rect(hx, hy, 4, 4, BODY_DK)
        cv.rect(hx + 1, hy + 1, 2, 2, BODY_SH)
    if i in (2, 3):
        cv.set(35, 28, SPARK)
        cv.set(37, 27, SPARK_DIM)
    return cv.img(bg)


def scene_sleepy(i, n=8, bg=BG):
    cv = Cv(bg)
    ground(cv, bg, 34)
    droop = [0, 0, 1, 1, 2, 2, 1, 0][i]
    stretch = -1 if droop == 2 else 0
    y = 28 - stretch + droop
    mode = "half" if i < 5 else ("closed" if i < 7 else "dazed")
    clawd_stretch(cv, 26, y, eyes=mode, stretch=stretch)
    side_arm(cv, 26, y)
    arm_nub(cv, 26, y, +1, dy=5)
    for k in range(3):
        ph = (i + k * 2) % 8
        if ph < 6:
            draw_z(cv, 50 + ph, 27 - ph, STEAM_HI if ph < 4 else STEAM)
    return cv.img(bg)


def scene_idle(i, n=4, bg=BG):
    cv = Cv(bg)
    ground(cv, bg, 34)
    bob = 1 if i in (1, 2) else 0
    clawd(cv, 26, 28, blink=(i == 3), bob=bob)
    return cv.img(bg)


SCENES = {
    "hot": (scene_hot, 10),
    "code": (scene_code, 8),
    "coffee": (scene_coffee, 8),
    "cat": (scene_cat, 12),
    "wave": (scene_wave, 6),
    "cheer": (scene_cheer, 8),
    "think": (scene_think, 6),
    "pizza": (scene_pizza, 8),
    "burger": (scene_burger, 8),
    "rice": (scene_rice, 8),
    "rub": (scene_rub, 6),
    "sleepy": (scene_sleepy, 8),
    "idle": (scene_idle, 4),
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
