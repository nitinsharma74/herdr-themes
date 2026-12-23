#!/usr/bin/env python3
"""Draws all of the art into mods/recess/art/: the eight Claudes, and a small one of each for
their sub-agents.
Needs img2webp (brew install webp). `--sheet out.html` also writes a contact sheet."""
import math, os, struct, subprocess, sys, tempfile, zlib
from concurrent.futures import ProcessPoolExecutor

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "mods", "recess", "art")
INK = "#3b1c14"


def rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def mix(a, b, k):
    return "#" + "".join(f"{round(x + (y - x) * k):02x}" for x, y in zip(rgb(a), rgb(b)))


def light(c, k=.25):
    return mix(c, "#fff4d6", k)


def dark(c, k=.25):
    return mix(c, "#2a1230", k)


class Pix(dict):
    """Art pixels: (x, y) -> "#rrggbb" or "#rrggbbaa"."""

    def box(self, x, y, w, h, c):
        for j in range(int(h)):
            for i in range(int(w)):
                self[(int(x) + i, int(y) + j)] = c
        return self

    def disc(self, cx, cy, rx, ry, c):
        for y in range(math.floor(cy - ry), math.ceil(cy + ry) + 1):
            for x in range(math.floor(cx - rx), math.ceil(cx + rx) + 1):
                if ((x - cx) / (rx + .3)) ** 2 + ((y - cy) / (ry + .3)) ** 2 <= 1:
                    self[(x, y)] = c
        return self

    def line(self, x0, y0, x1, y1, c, wide=2):
        n = int(max(abs(x1 - x0), abs(y1 - y0), 1))
        for i in range(n + 1):
            self.box(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), wide, 1, c)
        return self

    def put(self, other, dx=0, dy=0):
        for (x, y), c in other.items():
            self[(x + dx, y + dy)] = c
        return self

    def round(self):
        """Volume: lit from the top left, dark at the bottom right."""
        src = dict(self)
        for (x, y), c in src.items():
            if len(c) != 7:
                continue
            if (x - 1, y) not in src or (x, y - 1) not in src:
                self[(x, y)] = light(c)
            elif (x + 1, y) not in src or (x, y + 1) not in src:
                self[(x, y)] = dark(c)
        return self

    def outline(self, c=INK, under=True):
        for (x, y) in list(self):
            for near in ((x + 1, y), (x - 1, y), (x, y - 1), (x, y + 1))[: 4 if under else 3]:
                self.setdefault(near, c)
        return self


# ---- the farmers ----
W, H, FEET, MID = 64, 44, 42, 32  # the canvas, the row the feet stand on, the body's middle
BODY, LIT, SHADE, DEEP, BLUSH, EYE = "#dd7b5a", "#f29c7b", "#c4643f", "#a24f33", "#f0a58f", "#2a1410"
CLOTH = ["#4f79c9", "#f0d9a0", "#6bb56f", "#d2584f", "#7d5cc6", "#5fb35a", "#c9493f", "#8fc45a"]


def hat(p, who, cx, top):
    """On a 24-wide head whose first row is `top`."""
    if who == 0:    # straw hat, a red band
        p.disc(cx, top - 5, 7, 4, "#f2cc66").box(cx - 8, top - 4, 16, 2, "#d2584f")
        p.box(cx - 15, top - 2, 30, 2, "#f2cc66").box(cx - 13, top, 26, 1, "#c99536").box(cx - 15, top - 2, 30, 1, "#ffe49a")
        for x in range(-13, 14, 4):
            p.box(cx + x, top - 1, 2, 1, "#d9a944")
        p.box(cx - 3, top - 8, 2, 1, "#ffe49a").box(cx + 2, top - 7, 2, 1, "#d9a944")
    elif who == 1:  # beekeeper's hat and veil
        p.disc(cx, top - 4, 8, 3, "#f7ecd0").box(cx - 9, top - 3, 18, 1, "#c9b184")
        p.box(cx - 15, top - 2, 30, 2, "#f7ecd0").box(cx - 15, top - 1, 30, 1, "#d9c79c")
        for y in range(0, 12):
            for x in range(-13, 13):
                if (x + y) % 4 == 0 and y % 2 == 0 or x in (-13, 12):
                    p[(cx + x, top + y)] = "#6b5f52"
        p.box(cx - 13, top + 11, 26, 1, "#f7ecd0")
    elif who == 2:  # sun hat with a flower
        p.disc(cx, top - 4, 8, 4, "#f7a8c4").box(cx - 9, top - 3, 18, 1, "#fff6e6").disc(cx, top - 1, 15, 1, "#f7a8c4").box(cx - 12, top, 24, 1, "#d97ca0")
        p.box(cx + 5, top - 7, 5, 5, "#fff6e6").box(cx + 6, top - 8, 3, 7, "#fff6e6").box(cx + 6, top - 6, 3, 3, "#ffd045")
    elif who == 3:  # wool beanie
        p.disc(cx, top - 3, 10, 6, "#5b8def").box(cx - 11, top - 2, 22, 4, "#fff6e6")
        for x in range(-10, 11, 3):
            p.box(cx + x, top - 2, 1, 4, "#d5dbe8")
        for x in range(-8, 8, 4):
            p.box(cx + x, top - 5, 2, 1, "#fff6e6").box(cx + x + 1, top - 6, 2, 1, "#3f6bc4")
        p.disc(cx, top - 10, 2, 2, "#fff6e6").box(cx + 1, top - 9, 2, 2, "#d5dbe8")
    elif who == 4:  # a bent wizard hat
        for i in range(12):
            half = (12 - i) * 3 // 4
            p.box(cx - half + max(0, i - 6), top - 2 - i, 2 * half, 1, "#7d5cc6")
        p.box(cx + 5, top - 13, 3, 2, "#7d5cc6").box(cx + 7, top - 11, 2, 2, "#ffd45e")
        p.box(cx - 9, top - 3, 18, 2, "#ffd45e").box(cx - 1, top - 4, 3, 4, "#fff6e6").box(cx - 15, top - 1, 30, 2, "#5f43a3")
        p.box(cx - 4, top - 7, 2, 2, "#ffe49a").box(cx + 2, top - 9, 1, 1, "#ffe49a").box(cx + 3, top - 6, 1, 1, "#ffe49a")
    elif who == 5:  # frog hood
        p.box(cx - 12, top - 2, 24, 4, "#6cc25e").box(cx - 10, top - 3, 20, 1, "#6cc25e").box(cx - 13, top + 1, 2, 11, "#6cc25e").box(cx + 11, top + 1, 2, 11, "#4c9a48")
        for x in (-8, 7):
            p.disc(cx + x, top - 5, 3, 3, "#6cc25e").box(cx + x - 1, top - 6, 3, 3, "#fffbe6").box(cx + x, top - 6, 2, 2, EYE)
        p.box(cx - 3, top - 1, 6, 1, "#3d7f3f")
    elif who == 6:  # cowboy hat
        p.disc(cx, top - 5, 7, 4, "#a9713f").box(cx - 1, top - 9, 3, 2, "#7f5029").box(cx - 8, top - 4, 16, 2, "#5e3a1e").box(cx - 1, top - 4, 3, 2, "#ffd45e")
        p.box(cx - 14, top - 2, 28, 2, "#a9713f").box(cx - 16, top - 4, 3, 3, "#a9713f").box(cx + 13, top - 4, 3, 3, "#a9713f").box(cx - 13, top, 26, 1, "#7f5029")
    else:           # a sprout growing out of its head
        p.box(cx - 1, top - 6, 2, 7, "#5fa552").disc(cx - 5, top - 7, 4, 2, "#8fd06a").disc(cx + 5, top - 9, 4, 2, "#8fd06a")
        p.box(cx - 7, top - 7, 5, 1, "#5fa552").box(cx + 3, top - 9, 5, 1, "#5fa552").disc(cx, top, 5, 1, "#8a5a3a")


def outfit(p, who, x, top, height):
    """On the body, 24 wide from `x`; the face takes its first 11 rows."""
    c, low = CLOTH[who], top + height
    if who == 0:    # overalls
        p.box(x, low - 5, 24, 5, c).box(x + 6, low - 7, 12, 3, c).box(x + 3, low - 7, 2, 3, c).box(x + 19, low - 7, 2, 3, c)
        p.box(x + 9, low - 5, 6, 1, light(c)).box(x, low - 1, 24, 1, dark(c)).box(x + 6, low - 7, 1, 1, "#ffd45e").box(x + 17, low - 7, 1, 1, "#ffd45e")
    elif who == 1:  # a cream suit
        p.box(x, low - 5, 24, 5, "#f3e6c6").box(x, low - 1, 24, 1, "#cbb685").box(x + 11, low - 5, 1, 5, "#cbb685").box(x, low - 3, 24, 1, "#dccb9f")
    elif who == 2:  # an apron with a pocket
        p.box(x + 4, low - 6, 16, 6, c).box(x + 4, low - 6, 16, 1, light(c)).box(x + 9, low - 4, 6, 3, dark(c)).box(x + 10, low - 5, 1, 2, "#f7a8c4").box(x + 12, low - 5, 1, 2, "#ffd45e")
    elif who == 3:  # a scarf with a tail
        p.box(x - 1, low - 6, 26, 3, c).box(x - 1, low - 6, 26, 1, light(c)).box(x + 16, low - 4, 4, 6, c).box(x + 16, low, 4, 1, "#fff6e6")
        for i in range(2, 24, 5):
            p.box(x + i, low - 5, 2, 2, "#fff6e6")
    elif who == 4:  # a cape's collar and clasp
        p.box(x - 1, low - 6, 5, 6, c).box(x + 20, low - 6, 5, 6, dark(c)).box(x + 3, low - 6, 18, 2, "#5f43a3").box(x + 11, low - 6, 3, 3, "#ffd45e")
    elif who == 5:  # a raincoat with buttons
        p.box(x, low - 5, 24, 5, c).box(x, low - 5, 24, 1, light(c)).box(x, low - 1, 24, 1, dark(c)).box(x + 11, low - 4, 2, 1, "#ffd45e").box(x + 11, low - 2, 2, 1, "#ffd45e")
    elif who == 6:  # a bandana
        p.box(x, low - 6, 24, 2, c).box(x + 7, low - 4, 10, 1, c).box(x + 9, low - 3, 6, 1, c).box(x + 11, low - 2, 2, 1, c)
        for i in (3, 9, 14, 20):
            p.box(x + i, low - 5, 1, 1, "#fff6e6")
    else:           # a skirt of leaves
        for i in range(0, 24, 4):
            p.box(x + i, low - 4, 4, 3, c if i % 8 else "#6ea548").box(x + i + 1, low - 1, 2, 1, c if i % 8 else "#6ea548")


def job(p, fx, who, t, hx, hy):
    """What it does with its right hand at (hx, hy). `t`: 0-7. `fx` stays without an outline."""
    swing = math.sin(math.pi * t / 4)
    if who == 0:    # hoeing: up slowly, down fast
        a = math.radians((-70, -78, -84, -88, -60, 8, 14, -30)[t])
        x, y = hx + 11 * math.cos(a), hy + 11 * math.sin(a)
        p.line(hx - 3 * math.cos(a), hy - 3 * math.sin(a), x, y, "#b98a55").box(x - 1, y - 1, 5, 2, "#c5ccd8").box(x + 2, y + 1, 2, 2, "#8e97a8")
        if t in (5, 6):
            for i in range(3):
                fx.box(hx + 7 + i * 3, hy + 3 - (t - 5) * 3 - i % 2 * 2, 1 + i % 2, 1, "#a8724a")
    elif who == 1:  # calming the bees with smoke
        p.box(hx, hy - 3, 6, 7, "#b9c0cc").box(hx, hy - 3, 6, 1, "#e4e9f0").box(hx + 1, hy - 5, 4, 2, "#8e97a8").box(hx + 5, hy - 6, 3, 2, "#8e97a8")
        for i in range(4):
            k = (t + i * 2) % 8
            fx.disc(hx + 9 + k // 2 + (i % 2), hy - 7 - k * 2, k / 4, k / 4, "#f4f1ea" + ("c8", "a8", "78", "48")[k // 2])
    elif who == 2:  # watering
        d = round(swing)
        p.box(hx, hy - 2 + d, 8, 6, "#6fb7c9").box(hx, hy - 2 + d, 8, 1, "#b5e6ef").box(hx + 1, hy - 5 + d, 6, 1, "#4a8ea0").box(hx + 1, hy - 4 + d, 1, 2, "#4a8ea0").box(hx + 6, hy - 4 + d, 1, 2, "#4a8ea0")
        p.line(hx + 8, hy + 1 + d, hx + 11, hy - 1 + d, "#4a8ea0").box(hx + 11, hy - 3 + d, 2, 4, "#6fb7c9")
        for i in range(6):
            k = (t + i * 3) % 8
            fx.box(hx + 13 + i % 3, hy - 1 + d + k * 2, 1, 2, ("#a5dbe6", "#d5f2f7")[i % 2])
    elif who == 3:  # leaning on a crook, humming
        d = round(swing)
        p.line(hx + 1, hy - 10 + d, hx + 1, FEET, "#a9713f").box(hx + 1, hy - 12 + d, 6, 2, "#a9713f").box(hx + 6, hy - 12 + d, 2, 5, "#a9713f").box(hx + 4, hy - 8 + d, 2, 1, "#a9713f")
        for i in range(2):
            k = (t + i * 4) % 8
            x, y = hx + 9 + i * 2 + k % 3, hy - 6 - k
            fx.box(x, y, 2, 2, "#ffe49a").box(x + 2, y - 4, 1, 5, "#ffe49a").box(x + 3, y - 4, 1, 1, "#ffe49a")
    elif who == 4:  # growing things by magic
        a = math.radians(-60 + 25 * swing)
        x, y = hx + 9 * math.cos(a), hy + 9 * math.sin(a)
        p.line(hx, hy, x, y, "#5e3a1e")
        s = 1 + t % 2
        fx.box(x - s, y, 2 * s + 2, 2, "#ffe98a").box(x, y - s, 2, 2 * s + 2, "#ffe98a").box(x, y, 2, 2, "#ffffff")
        for i in range(7):
            k = (t + i * 3) % 8
            fx.box(hx + 5 + (i * 5) % 11, hy - 6 + k * 2, 1, 1 + i % 2, ("#ffe98a", "#c79bf2", "#9fe8ff")[i % 3])
    elif who == 5:  # its own rain cloud
        d = round(swing)
        fx.disc(hx + 4, hy - 13 + d, 4, 3, "#dfe8f2").disc(hx + 9, hy - 14 + d, 4, 4, "#f4f8fc").disc(hx + 13, hy - 12 + d, 2, 2, "#dfe8f2").box(hx + 1, hy - 11 + d, 14, 2, "#b3c3d6")
        for i in range(7):
            k = (t + i * 3) % 8
            fx.box(hx + 1 + (i * 5) % 14, hy - 8 + k * 2, 1, 2, ("#7fc4e8", "#b7e2f5")[i % 2])
    elif who == 6:  # tossing hay
        a = math.radians((15, 5, -20, -55, -70, -60, -35, 0)[t])
        x, y = hx + 9 * math.cos(a), hy + 9 * math.sin(a)
        p.line(hx - 4 * math.cos(a), hy - 4 * math.sin(a), x, y, "#b98a55")
        for d in (-2, 0, 2):
            p.line(x - d * math.sin(a), y + d * math.cos(a), x + 4 * math.cos(a) - d * math.sin(a), y + 4 * math.sin(a) + d * math.cos(a), "#8e97a8", 1)
        up = (0, 0, 2, 6, 11, 14, 11, 4)[t]
        for i in range(8):
            fx.box(hx + 7 + (i * 3) % 8 - (up // 5), hy - 2 - up + i % 4, 2, 1, ("#f6cf72", "#d9a53f")[i % 2])
    else:           # sowing by the handful
        p.box(hx - 2, hy + 1, 9, 6, "#b98a55").box(hx - 2, hy + 1, 9, 1, "#e0b479").box(hx - 2, hy + 4, 9, 1, "#85603a").box(hx - 1, hy, 7, 1, "#ffe49a")
        for i in range(6):
            k = (t + i * 1.4) % 8
            fx.box(hx + 6 + k, hy - 2 - math.sin(math.pi * k / 6) * 7 + (k if k > 5 else 0), 1, 1, "#ffe9a8")


def pose(who, eyes="open", look=0, arms=(8, 8), lift=(), up=0, squash=0, work=None, quilt=False, tilt=0):
    """One frame. `arms`: rows below the head's top; `lift`: legs off the floor; `up`: jump."""
    p, fx = Pix(), Pix()
    feet = FEET - up
    top, x = feet - 18 + squash, MID - 12
    height = 16 - squash
    if who == 4 and not quilt:  # the cape, behind
        for i in range(12):
            p.box(x - 2 - i // 4, top + 7 + i, 28 + i // 2, 1, "#5f43a3" if i < 11 else "#ffd45e")
    if not quilt:
        for n, dx in enumerate((2, 6, 16, 20)):
            p.box(x + dx, feet - 3, 2, 4 - (2 if n in lift else 0), DEEP if who != 5 else "#ffd45e")
    wide = 24 + (2 if squash > 1 else 0)
    x -= (wide - 24) // 2
    p.box(x, top, wide, height, BODY).box(x, top, wide, 2, LIT).box(x, top, 1, height, LIT)
    p.box(x + wide - 2, top + 2, 2, height - 2, SHADE).box(x, top + height - 1, wide, 1, SHADE)
    for i in range(0, height - 3, 2):
        p.box(x + wide - 3, top + 3 + i, 1, 1, SHADE)
    if who is not None and not quilt:
        outfit(p, who, x, top, height)
    sleeve = {0: "#fff1dc", 1: "#f3e6c6", 5: CLOTH[5]}.get(who)
    for ax, dy, c in ((x - 4, arms[0], BODY), (x + wide, arms[1], SHADE)):
        long = 4 if dy > 2 else 7
        p.box(ax, top + dy, 4, long, c).box(ax, top + dy, 4, 1, light(c))
        if sleeve:
            p.box(ax + (2 if ax < x else 0), top + dy, 2, long, sleeve)
    l, r, ey = x + 4 + look, x + wide - 6 + look, top + 4
    if eyes == "open":
        for e in (l, r):
            p.box(e, ey, 2, 4, EYE).box(e, ey, 1, 1, "#fff6e6")
    elif eyes == "wide":
        for e in (l, r):
            p.box(e - 1, ey - 1, 4, 5, "#fff6e6").box(e, ey, 2, 3, EYE).box(e, ey, 1, 1, "#fff6e6")
        p.box(MID - 2, ey + 5, 4, 3, "#8c2f28").box(MID - 1, ey + 7, 2, 1, "#f58f8f")
    elif eyes == "happy":
        for e in (l, r):
            p.box(e - 1, ey + 2, 1, 2, EYE).box(e, ey + 1, 2, 1, EYE).box(e + 2, ey + 2, 1, 2, EYE)
        p.box(MID - 3, ey + 4, 6, 1, EYE).box(MID - 2, ey + 5, 4, 2, "#8c2f28").box(MID - 1, ey + 6, 2, 1, "#f58f8f")
    else:
        for e in (l, r):
            p.box(e - 1, ey + 3, 4, 1, EYE)
    p.box(l - 2, ey + 5, 3, 1, BLUSH).box(r + 1, ey + 5, 3, 1, BLUSH)
    if eyes in ("open", "shut") and who is not None:
        p.box(MID - 1 + look, ey + 4, 2, 1, "#8c2f28")
    if who is not None:
        hat(p, who, MID + tilt, top + (1 if tilt else 0))
    if quilt:  # tucked in under patchwork
        c = CLOTH[who] if who is not None else CLOTH[0]
        for j in range(9):
            for i in range(-15, 15):
                patch = ((i + 15) // 5 + j // 4) % 3
                p[(MID + i, feet - 7 + j)] = "#fff6e6" if j == 0 else (c, light(c, .45), dark(c, .2))[patch]
    if work is not None:
        job(p, fx, who, work, x + wide + 2, top + arms[1] + 1)
    p.outline()
    return p.put(fx)


def clip(kind, who):
    """[(frame, ms)] of a farmer."""
    if kind == "work":
        beat = [(0, 0), (1, 0), (1, 1), (0, 0)]
        return [(pose(who, "shut" if t == 6 else "open", 1 if t < 5 else 0, (8 - (t % 4 > 1), 6 + beat[t % 4][1]), (), beat[t % 4][0] // 2, work=t), 170) for t in range(8)]
    if kind == "wave":
        return [(pose(who, "wide", 0, (-3, 6) if t % 2 else (0, 6)), 320) for t in range(2)]
    if kind == "sit":
        return [(pose(who, "happy", 0, (9, 9)), 2600), (pose(who, "happy", 0, (8, 8), squash=1), 700)]
    if kind == "sleep":
        return [(pose(who, "shut", 0, (10, 10), squash=(0, 1, 2, 1)[t], quilt=True, tilt=3), (900, 500, 900, 500)[t]) for t in range(4)]
    return [(pose(who), 3200), (pose(who, "shut"), 130)]


# ---- sub-agents: small Claudes, dressed like their agent ----
HW, HH = 24, 26


def cap(p, who, cx, top):
    """A farmer's hat, for a 14-wide head whose first row is `top`."""
    if who == 0:    # straw hat
        p.box(cx - 4, top - 5, 8, 3, "#f2cc66").box(cx - 3, top - 6, 6, 1, "#ffe49a").box(cx - 4, top - 3, 8, 1, "#d2584f").box(cx - 9, top - 2, 18, 2, "#f2cc66").box(cx - 8, top - 1, 16, 1, "#c99536")
    elif who == 1:  # beekeeper
        p.box(cx - 4, top - 5, 8, 3, "#f7ecd0").box(cx - 9, top - 2, 18, 2, "#f7ecd0").box(cx - 9, top - 1, 18, 1, "#d9c79c")
        for y in range(0, 7, 2):
            for x in range(-7 + y % 4 // 2, 7, 3):
                p[(cx + x, top + y)] = "#6b5f52"
    elif who == 2:  # sun hat with a flower
        p.box(cx - 5, top - 5, 10, 3, "#f7a8c4").box(cx - 5, top - 3, 10, 1, "#fff6e6").box(cx - 9, top - 2, 18, 2, "#f7a8c4").box(cx - 8, top - 1, 16, 1, "#d97ca0").box(cx + 2, top - 6, 3, 3, "#fff6e6").box(cx + 3, top - 5, 1, 1, "#ffd045")
    elif who == 3:  # beanie
        p.box(cx - 5, top - 5, 10, 3, "#5b8def").box(cx - 7, top - 2, 14, 3, "#fff6e6").box(cx - 1, top - 7, 3, 2, "#fff6e6")
        for x in range(-5, 7, 3):
            p.box(cx + x, top - 2, 1, 3, "#d5dbe8")
    elif who == 4:  # wizard
        for i in range(8):
            half = (9 - i) // 2
            p.box(cx - half + max(0, i - 4), top - 2 - i, 2 * half, 1, "#7d5cc6")
        p.box(cx - 5, top - 2, 10, 1, "#ffd45e").box(cx - 9, top - 1, 18, 1, "#5f43a3").box(cx - 1, top - 5, 1, 1, "#ffe49a")
    elif who == 5:  # frog hood
        p.box(cx - 7, top - 1, 14, 3, "#6cc25e").box(cx - 8, top + 1, 1, 7, "#6cc25e").box(cx + 7, top + 1, 1, 7, "#4c9a48")
        for x in (-6, 3):
            p.box(cx + x, top - 4, 4, 3, "#6cc25e").box(cx + x + 1, top - 3, 2, 2, "#fffbe6").box(cx + x + 2, top - 3, 1, 2, EYE)
    elif who == 6:  # cowboy
        p.box(cx - 4, top - 6, 8, 4, "#a9713f").box(cx - 4, top - 3, 8, 1, "#5e3a1e").box(cx - 8, top - 2, 16, 2, "#a9713f").box(cx - 9, top - 3, 2, 2, "#a9713f").box(cx + 7, top - 3, 2, 2, "#a9713f").box(cx - 7, top - 1, 14, 1, "#7f5029")
    else:           # sprout
        p.box(cx - 1, top - 4, 1, 5, "#5fa552").box(cx - 5, top - 5, 4, 2, "#8fd06a").box(cx, top - 6, 4, 2, "#8fd06a").box(cx - 3, top, 6, 1, "#8a5a3a")


def hand(who, eyes_shut=False, wave=None):
    p, fx = Pix(), Pix()
    feet = HH - 2
    top, x, c = feet - 12, 5, "#f3e6c6" if who == 1 else CLOTH[who]
    for dx in (1, 4, 8, 11):
        p.box(x + dx, feet - 2, 2, 3, DEEP if who != 5 else "#ffd45e")
    p.box(x, top, 14, 10, BODY).box(x, top, 14, 1, LIT).box(x, top, 1, 10, LIT).box(x + 13, top + 1, 1, 9, SHADE)
    p.box(x, top + 8, 14, 2, c).box(x, top + 9, 14, 1, dark(c))  # its clothes
    for e in (x + 3, x + 9):
        p.box(e, top + (5 if eyes_shut else 3), 2, 1 if eyes_shut else 3, EYE)
    p.box(x + 1, top + 6, 2, 1, BLUSH).box(x + 11, top + 6, 2, 1, BLUSH)
    up = 4 if wave is None else (-2, 0)[wave]
    p.box(x - 2, top + 4, 2, 3, BODY).box(x + 14, top + up, 2, 3 if wave is None else 5, SHADE)
    cap(p, who, x + 7, top)
    if wave is not None:
        fx.box(x + 16, top - 9, 2, 3, "#ff6a5e").box(x + 16, top - 5, 2, 1, "#ff6a5e")
    return p.outline().put(fx)


# ---- writing ----
def png(px, path, w, h, scale=4):
    clear = b"\0\0\0\0" * scale
    raw = bytearray()
    known = {}
    for y in range(h):
        row = bytearray(b"\0")
        for x in range(w):
            c = px.get((x, y))
            if c is None:
                row += clear
                continue
            if c not in known:
                known[c] = (bytes.fromhex(c[1:]) + (b"" if len(c) == 9 else b"\xff")) * scale
            row += known[c]
        raw += row * scale
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w * scale, h * scale, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))


def movie(name, frames, w, h, scale=4):
    with tempfile.TemporaryDirectory() as tmp:
        args = ["img2webp", "-loop", "0"]
        for n, (px, ms) in enumerate(frames):
            path = os.path.join(tmp, f"{n}.png")
            png(px, path, w, h, scale)
            args += ["-d", str(ms), "-lossless", path]
        subprocess.run([*args, "-o", os.path.join(OUT, name + ".webp")], check=True, capture_output=True)


def draw(task):
    kind, *a = task
    if kind == "clip":
        return movie(f"{a[0]}-{a[1]}", clip(*a), W, H)
    who = a[0]
    movie(f"kid-{who}", [(hand(who), 2900), (hand(who, True), 130)], HW, HH)
    movie(f"kid-wave-{who}", [(hand(who, wave=t), 320) for t in range(2)], HW, HH)


def sheet(path):
    rows = [[f"{c}-{i}.webp" for i in range(8)] for c in (*CLIPS, "kid", "kid-wave")]
    with open(path, "w") as f:
        f.write('<body style="margin:8px;background:#6a6880">' + "".join("<div>" + "".join(f'<img src="file://{os.path.abspath(OUT)}/{n}" style="zoom:.5;margin:4px">' for n in r) + "</div>" for r in rows))


CLIPS = ("work", "wave", "sit", "sleep", "stand")

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(6) as pool:
        list(pool.map(draw, [("clip", c, w) for c in CLIPS for w in range(8)] + [("kid", w) for w in range(8)]))
    if "--sheet" in sys.argv:
        sheet(sys.argv[sys.argv.index("--sheet") + 1])
    print(len(os.listdir(OUT)), "files in", os.path.normpath(OUT))
