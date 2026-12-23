#!/usr/bin/env python3
"""Check the Lineage themes: valid shape and readable contrast (WCAG ratios)."""
import json, re, sys, pathlib

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")

def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)

# (text, on, minimum): 4.5 body text, 3 for large/secondary text and graph marks.
PAIRS = [
    ("foreground", "background", 4.5), ("foreground", "chrome", 4.5),
    ("muted", "background", 4.5), ("muted", "chrome", 4.5),
    ("dim", "background", 3.0), ("dim", "selected", 3.0),
    ("accent_foreground", "accent", 4.5), ("solid_foreground", "solid", 4.5),
    ("working", "background", 3.0), ("blocked", "background", 3.0),
    ("done", "background", 3.0), ("idle", "background", 3.0), ("input", "background", 1.5),
]

def main():
    root = pathlib.Path(__file__).resolve().parent.parent / "themes"
    bad = 0
    for path in sorted(root.glob("*.json")):
        t = json.loads(path.read_text())
        c = {"background": t["background"], "foreground": t["foreground"], **t.get("colors", {})}
        vals = [t["background"], t["foreground"], t["selection"], t.get("cursor", "#000000"), *t["ansi"], *t.get("colors", {}).values()]
        if len(t["ansi"]) != 16 or not all(HEX.match(v) for v in vals):
            print(f"{path.name}: needs 16 ansi colors, all #rrggbb"); bad += 1
        for ansi in range(1, 7):
            r = ratio(t["ansi"][ansi], t["background"])
            if r < 3.0:
                print(f"{path.name}: ansi{ansi} on background {r:.2f} < 3.0"); bad += 1
        for fg, bg, need in PAIRS:
            r = ratio(c[fg], c[bg])
            mark = "ok " if r >= need else "LOW"
            bad += r < need
            print(f"{path.name:22} {mark} {fg:>17} on {bg:<10} {r:5.2f} (>= {need})")
    sys.exit(1 if bad else 0)

main()
