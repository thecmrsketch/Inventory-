#!/usr/bin/env python3
"""Measure the colour of a graded clip across its whole length, not on one frame.

  measure.py clip.mov --out m/ --box skin:.42,.20,.06,.08 --box white:.30,.55,.05,.08 --box sky:.1,.02,.3,.1
  measure.py film.mp4 --out m/ --start 12.2 --end 15.0 --box skin:...
  measure.py clip.mov --out m/ --box skin:... --against ref.jpg --against-box skin:...

Boxes are NAME:x,y,w,h as fractions of the picture. Put skin boxes on evenly lit skin, away from shine and make-up edges.
A box stays in one place: if the subject moves, measure a short range (--start/--end) where it is still inside the box.
Only use this on display-ready pictures (Rec.709 out of Resolve). Numbers from log footage mean nothing here.
IRE here is the Rec.709 code value as a percentage (0 black, 100 white). Nothing leaves the computer.
"""
import argparse
import colorsys
import os

from crewlib import *

IMG = (".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp")
SKIN_LINE = 123.0     # degrees on the vectorscope


def parse_box(s):
    try:
        name, v = s.split(":")
        x, y, w, h = map(float, v.split(","))
    except ValueError:
        die(f"bad box {s!r}; use name:x,y,w,h")
    if not (0 <= x < 1 and 0 <= y < 1 and 0 < w <= 1 - x + 1e-9 and 0 < h <= 1 - y + 1e-9):
        die(f"box {s!r} is outside the picture (use fractions from 0 to 1)")
    return name, (x, y, w, h)


def load(path, n, start=0.0, end=None, width=960):
    """n frames spread over the range, as float RGB 0-1, plus neighbouring pairs for flicker."""
    if path.lower().endswith(IMG):
        im = Image.open(os.path.expanduser(path)).convert("RGB")
        im.thumbnail((width, 4000))
        return [np.asarray(im) / 255.0], [0.0], None
    info = probe(path)
    w, h = fit(info, width)
    end = min(end or info["dur"], info["dur"] or 1e9)
    if end <= start:
        die("--end must be after --start")
    if info["transfer"] in ("arib-std-b67", "smpte2084"):
        print("warning: this file is HDR; IRE and Lab numbers assume Rec.709")
    fps, total = info["fps"], max(1, round((end - start) * info["fps"]))
    want = sorted(set(np.linspace(0, total - 1, min(n, total)).round().astype(int).tolist()))
    keep, mean, small = [], [], None
    for i, f in enumerate(frames(path, w, h, max(0, start - .5 / fps), end - start + .5 / fps, flags="neighbor")):
        if i >= total:
            break
        mean.append(luma(f[::8, ::8]).mean() / 2.55)
        if i in want:
            keep.append(f / 255.0)
    if not keep:
        die("no frames decoded")
    return keep, [start + i / fps for i in want[: len(keep)]], np.array(mean)


def crop(f, b):
    H, W = f.shape[:2]
    x, y, w, h = b
    return f[int(y * H):max(int((y + h) * H), int(y * H) + 1), int(x * W):max(int((x + w) * W), int(x * W) + 1)]


def patch(px):
    """Median of a patch, described the way a colourist reads it."""
    c = np.median(px.reshape(-1, 3), 0)
    L, a, b = lab(c)
    cb, cr = cbcr(c)
    chroma = float(np.hypot(a, b))
    ang = float(np.degrees(np.arctan2(cr, cb)) % 360)
    return dict(rgb=[round(float(v) * 255) for v in c], ire=round(float(luma(c)) * 100, 1), L=round(float(L), 1), a=round(float(a), 1),
                b=round(float(b), 1), chroma=round(chroma, 1), hue=round(float(np.degrees(np.arctan2(b, a)) % 360), 1),
                hsv_hue=round(colorsys.rgb_to_hsv(*map(float, c))[0] * 360, 1), scope_angle=round(ang, 1) if chroma > 3 else None,
                scope_sat=round(float(np.hypot(cb, cr)) * 200, 1),
                from_skin_line=round((ang - SKIN_LINE + 180) % 360 - 180, 1) if chroma > 3 else None)


def cast(f):
    """Average colour of the least colourful pixels in shadows, middle and highlights: where a cast hides."""
    p = lab(f[::3, ::3].reshape(-1, 3))
    ch = np.hypot(p[:, 1], p[:, 2])
    out = {}
    for n, lo, hi in (("shadows", 3, 25), ("middle", 30, 65), ("highlights", 72, 97)):
        k = (p[:, 0] > lo) & (p[:, 0] < hi)
        if k.sum() < 200:
            out[n] = None
            continue
        q = p[k][ch[k] <= np.percentile(ch[k], 20)]
        out[n] = dict(a=round(float(np.median(q[:, 1])), 1), b=round(float(np.median(q[:, 2])), 1))
    return out


def name_cast(v):
    if not v:
        return "too few pixels"
    a, b = v["a"], v["b"]
    if np.hypot(a, b) < 2.5:
        return f"clean (a {a:+.1f}, b {b:+.1f})"
    w = ([] if abs(a) < 1.5 else ["magenta" if a > 0 else "green"]) + ([] if abs(b) < 1.5 else ["yellow" if b > 0 else "blue"])
    return f"{'-'.join(w)} (a {a:+.1f}, b {b:+.1f})"


def scopes(f, boxes, title):
    """The frame with its boxes, an RGB parade and a vectorscope with the skin line."""
    h, w = f.shape[:2]
    W, PH = 960, 300
    im = Image.new("RGB", (W + 620, max(h * W // w, PH * 2 + 40, PH + 80 + 96 * len(boxes)) + 28), BG)
    im.paste(Image.fromarray((f * 255).astype(np.uint8)).resize((W, h * W // w)), (0, 28))
    d = ImageDraw.Draw(im)
    label(d, (6, 5), title, 15, box=None)
    for n, (x, y, bw, bh) in boxes.items():
        H = h * W // w
        d.rectangle((x * W, 28 + y * H, (x + bw) * W, 28 + (y + bh) * H), outline=HOT, width=2)
        label(d, (x * W + 3, max(28, 10 + y * H)), n, 12)       # above the box, so what is inside stays visible
    par = np.zeros((PH, 600, 3))
    s = f[::2, np.linspace(0, w - 1, 200).astype(int)]
    for c in range(3):
        yy = ((1 - s[..., c]) * (PH - 1)).astype(int)
        np.add.at(par, (yy, np.broadcast_to(np.arange(200) + 200 * c, yy.shape), c), 1)
    par = np.clip(par / 6, 0, 1) ** .5
    par = np.clip(par + .35 * par.max(2, keepdims=True), 0, 1)
    im.paste(Image.fromarray((par * 255).astype(np.uint8)), (W + 14, 34))
    for v in (0, 25, 50, 75, 100):
        y = 34 + (1 - v / 100) * (PH - 1)
        d.line((W + 14, y, W + 614, y), fill=(60, 60, 64))
        label(d, (W + 16, min(y + 1, 34 + PH - 14)), str(v), 10, DIM, None)
    vs = np.zeros((PH, PH))
    cb, cr = cbcr(f[::2, ::2])
    np.add.at(vs, (np.clip(PH / 2 - cr * PH * .95, 0, PH - 1).astype(int), np.clip(PH / 2 + cb * PH * .95, 0, PH - 1).astype(int)), 1)
    g = (np.clip(vs / 12, 0, 1) ** .4 * 255).astype(np.uint8)
    ox, oy = W + 14, 44 + PH
    im.paste(Image.fromarray(np.dstack([g // 2, g, g // 2])), (ox, oy))
    r = np.radians(SKIN_LINE)
    d.line((ox + PH / 2, oy + PH / 2, ox + PH / 2 + np.cos(r) * PH * .47, oy + PH / 2 - np.sin(r) * PH * .47), fill=HOT, width=2)
    label(d, (ox + PH + 12, oy + 4), "Orange line: skin hue", 13, HOT, None)
    y = oy + 28
    for n, b in boxes.items():
        q = patch(crop(f, b))
        d.rectangle((ox + PH + 12, y, ox + PH + 32, y + 20), fill=tuple(q["rgb"]))
        label(d, (ox + PH + 38, y + 2), f"{n}  {q['ire']:.0f} IRE  L{q['L']:.0f} C{q['chroma']:.0f} h{q['hue']:.0f}", 13, box=None)
        x0, y0 = max(0, b[0] - b[2]), max(0, b[1] - b[3])              # close view: is the box really on skin?
        z = crop(f, (x0, y0, min(3 * b[2], 1 - x0), min(3 * b[3], 1 - y0)))
        k = min(180 / z.shape[1], 66 / z.shape[0])
        zw, zh = max(1, int(z.shape[1] * k)), max(1, int(z.shape[0] * k))
        im.paste(Image.fromarray((z * 255).astype(np.uint8)).resize((zw, zh)), (ox + PH + 38, y + 22))
        sx, sy, cx, cy = w * k, h * k, ox + PH + 38, y + 22
        d.rectangle((cx + (b[0] - x0) * sx, cy + (b[1] - y0) * sy, cx + (b[0] + b[2] - x0) * sx, cy + (b[1] + b[3] - y0) * sy), outline=HOT)
        y += 96
    return im


def measure(fr, times, mean, boxes):
    allp = np.concatenate([f[::4, ::4].reshape(-1, 3) for f in fr])
    y = luma(allp) * 100
    r = dict(frames=len(fr), blacks_p1=round(float(np.percentile(y, 1)), 1), middle=round(float(np.median(y)), 1),
             whites_p99=round(float(np.percentile(y, 99)), 1),
             clipped_high=round(float((allp.max(1) >= 254 / 255).mean() * 100), 2), crushed=round(float((allp.max(1) <= 1 / 255).mean() * 100), 2),
             chroma_p95=round(float(np.percentile(np.hypot(*lab(allp)[:, 1:].T), 95)), 1), cast=cast(np.concatenate(fr)))
    if mean is not None and len(mean) > 6:
        k = min(9, len(mean) // 2 * 2 - 1)
        t = np.convolve(np.pad(mean, k // 2, "edge"), np.ones(k) / k, "valid")
        r["flicker"] = round(float(np.std(mean - t)), 3)
        r["drift"] = round(float(np.ptp(t)), 1)
    r["boxes"] = {}
    for n, b in boxes.items():
        v = [patch(crop(f, b)) for f in fr]
        m = patch(np.median(np.stack([np.median(crop(f, b).reshape(-1, 3), 0) for f in fr]), 0)[None])
        p = np.concatenate([crop(f, b).reshape(-1, 3) for f in fr])
        m["texture"] = round(float(np.mean([np.std(luma(crop(f, b))) for f in fr]) * 100), 2)
        m["clipped"] = round(float((p.max(1) >= 254 / 255).mean() * 100), 1)
        m["ire_range"] = [min(x["ire"] for x in v), max(x["ire"] for x in v)]
        m["hue_range"] = [min(x["hue"] for x in v), max(x["hue"] for x in v)]
        r["boxes"][n] = m
    return r


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file")
    ap.add_argument("--out", required=True)
    ap.add_argument("--start", type=float, default=0)
    ap.add_argument("--end", type=float)
    ap.add_argument("--frames", type=int, default=12)
    ap.add_argument("--box", action="append", default=[], type=parse_box)
    ap.add_argument("--against", help="reference still or clip, or the previous grade")
    ap.add_argument("--against-start", type=float, default=0)
    ap.add_argument("--against-end", type=float)
    ap.add_argument("--against-box", action="append", default=[], type=parse_box)
    o = ap.parse_args(argv)
    out = out_dir(o.out)
    boxes = dict(o.box)
    TROUBLE.clear()
    fr, t, mean = load(o.file, o.frames, o.start, o.end)
    r = measure(fr, t, mean, boxes)
    sheet = [scopes(fr[i], boxes, f"{os.path.basename(o.file)}   {tc(t[i])}") for i in sorted({0, len(fr) // 2, len(fr) - 1})]
    md = [f"# Colour of {os.path.basename(o.file)}", "", f"{r['frames']} frames across {tc(t[0])} to {tc(t[-1])}.", "",
          f"- Blacks (darkest 1%): {r['blacks_p1']} IRE. Middle: {r['middle']}. Whites (brightest 1%): {r['whites_p99']}.",
          f"- Clipped: {r['clipped_high']}%. Crushed to zero: {r['crushed']}%. Strongest colour (95th): {r['chroma_p95']}.",
          *[f"- Least colourful pixels, {k}: {name_cast(v)}" for k, v in r["cast"].items()]]
    md += [f"- FILE PROBLEM: {x}" for x in dict.fromkeys(TROUBLE)]
    if "flicker" in r:
        md.append(f"- Frame-to-frame brightness flicker {r['flicker']} IRE{' (look at it)' if r['flicker'] > .35 else ''}, slow drift {r['drift']} IRE.")
    if boxes:
        md += ["", "| patch | RGB | IRE (range over time) | L | strength (Lab chroma) | Lab hue (range) | HSV hue | vectorscope angle | texture | clipped % |", "|" + "---|" * 10]
        for n, m in r["boxes"].items():
            md.append(f"| {n} | {m['rgb']} | {m['ire']} ({m['ire_range'][0]}-{m['ire_range'][1]}) | {m['L']} | {m['chroma']} | "
                      f"{m['hue']} ({m['hue_range'][0]}-{m['hue_range'][1]}) | {m['hsv_hue']:.0f} | {m['scope_angle']} | {m['texture']} | {m['clipped']} |")
        for n, m in r["boxes"].items():
            if np.ptp(m["ire_range"]) > 18 or 40 < np.ptp(m["hue_range"]) < 320:
                m["moved"] = True
                md.append(f"- WARNING: '{n}' changes a lot during the range, so the subject probably left the box. Shorten --start/--end or move the box; do not grade from this number.")
    if o.against:
        ab = dict(o.against_box)
        rf, rt, rm = load(o.against, o.frames, o.against_start, o.against_end)
        q = measure(rf, rt, rm, ab)
        r["against"] = q
        sheet.append(scopes(rf[len(rf) // 2], ab, f"REFERENCE {os.path.basename(o.against)}"))
        md += ["", f"## Against {os.path.basename(o.against)}",
               f"- Blacks {r['blacks_p1']} / {q['blacks_p1']}, middle {r['middle']} / {q['middle']}, whites {r['whites_p99']} / {q['whites_p99']} (this / reference)"]
        for n in boxes.keys() & ab.keys():
            x, y = r["boxes"][n], q["boxes"][n]
            e = de2000([x[k] for k in "Lab"], [y[k] for k in "Lab"])
            x["delta_e"] = round(e, 1)
            md.append(f"- {n}: difference {e:.1f} (dE2000). Lightness {x['L'] - y['L']:+.1f}, strength {x['chroma'] - y['chroma']:+.1f}, "
                      f"hue {(x['hue'] - y['hue'] + 180) % 360 - 180:+.1f}")
    im = Image.new("RGB", (max(s.width for s in sheet), sum(s.height for s in sheet)), BG)
    y = 0
    for s in sheet:
        im.paste(s, (0, y))
        y += s.height
    if im.height > 2400:
        im.thumbnail((2000, 2400))
    im.save(os.path.join(out, "scopes.jpg"), quality=90)
    md += ["", f"Look at {os.path.join(out, 'scopes.jpg')}: first, middle and last frame with parade and vectorscope.",
           "Check in the close views that every box sits where you meant, on lit skin and not on hair or background.",
           "The cast lines are clues. A coloured wall, party light or window light can cause them without anything being wrong."]
    with open(os.path.join(out, "measure.md"), "w") as f:
        f.write("\n".join(md) + "\n")
    save_json(os.path.join(out, "measure.json"), r)
    print("\n".join(md))
    return r


if __name__ == "__main__":
    main()
