#!/usr/bin/env python3
"""Make a sky mask for a whole shot, check it for flicker, and report how much sky detail is really there.

  sky.py clip.mov --out sky/                                    find the sky by itself
  sky.py clip.mov --out sky/ --sky .1,.02,.3,.1 --not .4,.3,.2,.4     teach it: boxes of sky and not-sky
  sky.py clip.mov --out sky/ --start 2 --end 5 --log            source is log, judge clipping on log levels

Writes matte.mov (white = sky, lined up with the start of the source file, black before --start), sky.jpg (check this) and sky.json.
The mask is for an external matte in Resolve. Try Magic Mask or a qualifier first when someone is at the machine.
Recovery itself is done in Resolve on the raw or log source: a mask cannot bring back clipped channels.
"""
import argparse
import os
import subprocess

from crewlib import *

SW = 240


def flood(ok):
    """Parts of ok that connect to the top edge."""
    m = np.zeros_like(ok)
    m[:4] = ok[:4]
    while True:
        n = m.copy()
        n[1:] |= m[:-1]
        n[:-1] |= m[1:]
        n[:, 1:] |= m[:, :-1]
        n[:, :-1] |= m[:, 1:]
        n &= ok
        if n.sum() == m.sum():
            return n
        m = n


def seeds(f, like=None):
    """Smooth, bright-for-this-picture area that touches the top: blue to neutral, or the colours the user pointed at."""
    g = luma(f)
    rough = np.sqrt(np.maximum(boxsum(g ** 2, 2) - boxsum(g, 2) ** 2, 0))
    r, gr, b = (f[..., i].astype(float) for i in range(3))
    colour = (b >= r - 18) & (b >= gr - 22) & (gr >= r - 25)          # blue, grey, white or haze; not foliage, skin or warm walls
    bright = g > max(50, .5 * np.percentile(g, 92))
    if like is not None:
        mid, spread = like
        colour = (np.abs(f - mid) < 3 * spread + 14).all(2)
        return flood((rough < 9) & colour)
    return flood((rough < 7) & colour & bright)


def bins(f):
    q = (f >> 3).astype(int)
    return (q[..., 0] << 10) + (q[..., 1] << 5) + q[..., 2]


def smooth_hist(h):
    h = h.reshape(32, 32, 32).astype(float)
    for ax in range(3):
        for _ in range(2):
            p = np.pad(h, [(1, 1) if i == ax else (0, 0) for i in range(3)], "edge")
            s = [slice(None)] * 3
            def at(k):
                s[ax] = slice(k, k + 32)
                return p[tuple(s)]
            h = (at(0) + 2 * at(1) + at(2)) / 4
    return h.ravel()


def box_mask(boxes, h, w):
    m = np.zeros((h, w), bool)
    for x, y, bw, bh in boxes:
        m[int(y * h):int((y + bh) * h) + 1, int(x * w):int((x + bw) * w) + 1] = True
    return m


def guided(I, p, r, eps):
    """Make the mask follow the picture's own edges (grey guided filter)."""
    mI, mp = boxsum(I, r), boxsum(p, r)
    a = (boxsum(I * p, r) - mI * mp) / (boxsum(I * I, r) - mI * mI + eps)
    b = mp - a * mI
    return np.clip(boxsum(a, r) * I + boxsum(b, r), 0, 1)


def small(f, h):
    return np.asarray(Image.fromarray(f).resize((SW, h), Image.BOX))


def parse(s):
    try:
        v = tuple(map(float, s.split(",")))
        assert len(v) == 4 and all(0 <= x <= 1 for x in v)
        return v
    except (ValueError, AssertionError):
        die(f"bad box {s!r}; use x,y,w,h as fractions")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file")
    ap.add_argument("--out", required=True)
    ap.add_argument("--start", type=float, default=0)
    ap.add_argument("--end", type=float)
    ap.add_argument("--sky", action="append", default=[], type=parse)
    ap.add_argument("--not", dest="nope", action="append", default=[], type=parse)
    ap.add_argument("--width", type=int, default=960, help="working width; use 1920 for fine edges")
    ap.add_argument("--log", action="store_true", help="input is log footage")
    o = ap.parse_args(argv)
    TROUBLE.clear()
    info, out = probe(o.file), out_dir(o.out)
    fps = info["fps"]
    w, h = fit(info, min(o.width, info["w"] // 2 * 2))
    sh = max(2, round(SW * info["h"] / info["w"]))
    dur = (o.end or info["dur"]) - o.start
    if dur <= 0:
        die("--end must be after --start")

    # 1. learn this shot's sky colours from frames across the whole range, so the mask uses one rule throughout
    yes, no, area, clip = np.zeros(32768), np.zeros(32768), [], []
    learn = [grab(o.file, o.start + dur * k, w, h, fps) for k in np.linspace(.02, .96, 9)]
    like = None
    if o.sky:
        px = np.concatenate([small(f, sh)[box_mask(o.sky, sh, SW)] for f in learn]).astype(float)
        like = px.mean(0), px.std(0)
    for f in learn:
        s = small(f, sh)
        m = (seeds(s, like) | box_mask(o.sky, sh, SW)) & ~box_mask(o.nope, sh, SW)
        area.append(m)
        b = bins(s)
        yes += np.bincount(b[m], minlength=32768)
        no += np.bincount(b[~m], minlength=32768)
        if o.nope:
            no += 6 * np.bincount(b[box_mask(o.nope, sh, SW)], minlength=32768)
    share = float(np.mean([a.mean() for a in area]))
    if share < (.001 if o.sky else .01):
        die("no clear sky found" + (" where you pointed" if o.sky else ". Point at it with --sky x,y,w,h, or this shot has no sky to mask"))
    y, n = smooth_hist(yes) + 1e-9, smooth_hist(no) + 1e-9
    P = y / (y + n * 1.0)
    P[(yes + no) == 0] *= .6

    # 2. every frame: colour rule, kept near the sky area, edges from the picture, steadied over time
    matte = os.path.join(out, "matte.mov")
    if os.path.lexists(matte):
        die(f"{matte} already exists; use a new --out folder for every mask")
    enc = subprocess.Popen(["ffmpeg", "-nostdin", "-n", "-v", "error", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{w}x{h}", "-r", f"{fps:.6f}",
                            "-i", "-", "-vf", f"scale={info['w'] // 2 * 2}:{info['h'] // 2 * 2}:flags=bicubic,format=yuv422p10le",
                            "-c:v", "prores_ks", "-profile:v", "3", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                            "file:" + matte], stdin=subprocess.PIPE)
    for _ in range(round(o.start * fps)):            # black up to --start, so the mask lines up with the whole source clip
        enc.stdin.write(bytes(w * h))
    prev = pg = None
    change, cover, count, keep = [], [], 0, {}
    total = max(1, round(dur * fps))
    show = {0, total // 3, 2 * total // 3, max(0, total - 2)}
    for i, f in enumerate(frames(o.file, w, h, max(0, o.start - .5 / fps), dur + .5 / fps)):
        if i >= total:
            break
        s = small(f, sh)
        near = seeds(s, like) | box_mask(o.sky, sh, SW)
        near = boxsum((boxsum(near.astype(float), 6) > .02).astype(float), 5)      # leaves gaps between branches reachable
        if o.nope:
            near[box_mask(o.nope, sh, SW)] = 0
        near = np.asarray(Image.fromarray((near * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)) / 255
        g = luma(f) / 255
        r = max(2, w // 240)
        m = guided(g, boxsum(P[bins(f)], 1) * near, r, 4e-4)
        m = np.clip((m - .3) / .45, 0, 1)
        if prev is not None:
            still = np.exp(-np.abs(boxsum(g - pg, 2)) * 40)                         # hold the mask only where the picture is not changing
            m = m * (1 - .6 * still) + prev * .6 * still
            change.append(float(np.abs(m - prev)[still > .8].mean()) if (still > .8).any() else 0)
        prev, pg = m, g
        cover.append(float(m.mean()))
        solid = m > .9
        px = f[solid]
        if len(px):
            top = 250 if not o.log else max(235, int(np.percentile(f.max(2), 99.99)) - 1)
            clip.append((float((px.max(1) >= top).mean()), float((px.min(1) >= top).mean()), float(np.std(luma(px))), float(luma(px).mean())))
        if i in show:
            keep[i] = (f.copy(), m.copy())
        enc.stdin.write((m * 255).round().astype(np.uint8).tobytes())
        count += 1
    enc.stdin.close()
    if enc.wait() or not count:
        die("could not write the matte")
    any_c, all_c, tex, lev = (float(np.mean(c)) for c in zip(*clip)) if clip else (0, 0, 0, 0)
    c = np.array(change or [0])
    res = dict(frames=count, coverage=round(float(np.mean(cover)) * 100, 1), flicker=round(float(c.mean()) * 100, 3),
               worst_jump=round(float(c.max()) * 100, 2), worst_at=round(o.start + (int(c.argmax()) + 1) / fps, 2),
               clipped_any=round(any_c * 100, 1), clipped_all=round(all_c * 100, 1), tone_variation=round(tex, 1), matte=matte)
    if res["coverage"] < (.1 if o.sky else 1):
        die(f"the mask came out almost empty. Point at the sky with --sky x,y,w,h and look at {out}")
    if all_c > .5:
        res["verdict"] = "mostly gone: all channels are clipped in over half the sky. Roll it off gently or keep it white; do not try to pull it down."
    elif any_c > .3:
        res["verdict"] = "partly recoverable: one channel is clipped, so colour will be wrong if pulled hard. Go back to the raw/log source and use highlight recovery."
    elif tex < 3 and lev > 215 and not o.log:
        res["verdict"] = "flat white in this file: no detail to pull out here. Check the raw/log source; if it is flat there too, leave it a clean soft white."
    else:
        res["verdict"] = "detail is there: bring it down with the mask, then add contrast inside it."
    res["verdict"] = f"in the {res['coverage']}% of the picture this mask covers, " + res["verdict"]
    if TROUBLE:
        res["file_problem"] = TROUBLE[0]
    rows = []
    for i, (f, m) in sorted(keep.items()):
        red = f * (1 - .6 * m[..., None]) + np.array([255, 40, 40]) * .6 * m[..., None]
        L = np.concatenate([f, np.repeat((m * 255).astype(np.uint8)[..., None], 3, 2), red.astype(np.uint8)], 1)
        im = Image.fromarray(L)
        im.thumbnail((1880, 2000))
        label(ImageDraw.Draw(im), (6, 6), tc(o.start + i / fps), 15)
        rows.append(im)
    sheet = Image.new("RGB", (max(r.width for r in rows), sum(r.height for r in rows)), BG)
    yy = 0
    for r in rows:
        sheet.paste(r, (0, yy))
        yy += r.height
    sheet.save(os.path.join(out, "sky.jpg"), quality=90)
    save_json(os.path.join(out, "sky.json"), res)
    print(json.dumps(res, indent=1))
    print(f"Look at {os.path.join(out, 'sky.jpg')} before believing the verdict: picture, mask, mask over picture. Grey over leaves or people: add --not boxes. Sky left out: add --sky boxes. Then run again into a new folder.")
    if res["worst_jump"] > 2:
        print(f"The mask jumps at {res['worst_at']} s. Watch that moment.")
    return res


if __name__ == "__main__":
    main()
