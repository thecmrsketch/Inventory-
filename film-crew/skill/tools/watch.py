#!/usr/bin/env python3
"""Watch a video the way an editor does: every frame is analysed, and the pages show movement, cuts and sound.

  watch.py film.mp4 --out notes/            whole film: shots, motion, cuts, rhythm, sound
  watch.py film.mp4 --out notes/ --start 40 --end 55
  watch.py film.mp4 --out notes/ --burst 12.4 --span 1    every single frame around one moment
  watch.py film.mp4 --out notes/ --still 12.4             one large frame, for reading a face
  watch.py film.mp4 --out notes/ --cuts cuts.json         exact cut times (seconds) from the timeline
  watch.py film.mp4 --out notes/ --keep keep.json         warns about cuts inside moments that must play whole, in this film's own time:
                                                          [{"from":16.5,"to":22.0,"what":"countdown"}]
                                                          (resolve_crew.py check --film-keep makes it from source times)
  watch.py film.mp4 --out notes/ --whisper MODEL.bin      adds a transcript through local whisper-cli

Writes watch.md (read this first), watch.json, shots_*.jpg, cuts_*.jpg, rhythm.jpg. Nothing leaves the computer.
"""
import argparse
import os
import shutil
import subprocess
import tempfile

from crewlib import *

AW, STEP = 160, 0.05


def shift(a, b, win):
    """Global camera shift between two small grey frames, by phase correlation."""
    F = np.fft.rfft2((a - a.mean()) * win) * np.conj(np.fft.rfft2((b - b.mean()) * win))
    c = np.fft.irfft2(F / (np.abs(F) + 1e-6), a.shape)
    y, x = np.unravel_index(np.argmax(c), c.shape)
    H, W = a.shape
    dy, dx = (y - H if y > H // 2 else y), (x - W if x > W // 2 else x)
    return (int(dx), int(dy)) if c[y, x] > 0.08 and abs(dx) < W // 4 and abs(dy) < H // 4 else (0, 0)


def analyse(path, info, start, dur):
    """One pass over every frame."""
    w, h = fit(info, AW)
    win = np.outer(np.hanning(h), np.hanning(w))
    rows, sal, prev, ph = [], [], None, None
    for f in frames(path, w, h, start, dur):
        g = luma(f)
        q = (f >> 5).astype(int)
        hist = np.bincount((q[..., 0] * 64 + q[..., 1] * 8 + q[..., 2]).ravel(), minlength=512) / (w * h)
        lap = 4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:]
        if prev is None:
            d = hd = res = 0.0
            sx = sy = 0
            m = np.zeros_like(g)
        else:
            d = float(np.abs(g - prev).mean())
            hd = float(np.abs(hist - ph).sum() / 2)
            sx, sy = shift(g, prev, win)
            m = np.abs(g - np.roll(prev, (sy, sx), (0, 1)))
            if sy > 0:
                m[:sy] = 0
            elif sy < 0:
                m[sy:] = 0
            if sx > 0:
                m[:, :sx] = 0
            elif sx < 0:
                m[:, sx:] = 0
            res = float(m.mean())
        # where the eye probably goes: local contrast + colour + movement, slightly centre-weighted (an estimate)
        c = np.abs(boxsum(g, 2) - boxsum(g, 14)) + 0.5 * np.abs(boxsum(np.ptp(f.astype(float), axis=2), 2) - np.ptp(f.astype(float), axis=2).mean())
        s = boxsum((c / (c.mean() + 1e-6) + 1.5 * m / (m.mean() + 1.0)) * (0.4 + win), 5)
        y, x = np.unravel_index(np.argmax(s), s.shape)
        sal.append((x / w, y / h))
        rows.append((d, hd, res, sx / w, sy / h, float(lap.var()), float(g.mean()), float((g > 250).mean()), float(g.std())))
        prev, ph = g, hist
    if len(rows) < 2:
        die("fewer than two frames could be decoded in that range")
    k = ["diff", "hist", "motion", "camx", "camy", "sharp", "luma", "blown", "contrast"]
    a = np.array(rows)
    return {n: a[:, i] for i, n in enumerate(k)} | {"eye": np.array(sal)}


def find_cuts(A, fps):
    """Hard cuts: a one-frame jump that stands out from its surroundings and does not jump straight back."""
    s = A["hist"] + A["diff"] / 60
    cuts, flashes = [], []
    for i in range(1, len(s)):
        near = np.r_[s[max(1, i - 8):i], s[i + 1:i + 9]]
        base = np.median(near) if len(near) else 0
        if s[i] < 0.28 or s[i] < 3 * base + 0.12:
            continue
        lum = A["luma"]
        back = [j for j in range(i + 1, min(i + 4, len(s))) if s[j] > 0.6 * s[i]]
        if back and i > 1 and abs(lum[back[0]] - lum[i - 1]) < 0.25 * abs(lum[i] - lum[i - 1]):
            flashes.append(i)          # light flash or a stray 1-3 frame insert
            continue
        if flashes and i - flashes[-1] <= 3:
            continue
        if cuts and i - cuts[-1] < 3:
            continue
        cuts.append(i)
    return cuts, flashes


def describe(A, a, b, fps):
    m, cx, cy = A["motion"][a + 1:b], A["camx"][a + 1:b], A["camy"][a + 1:b]
    if not len(m):
        m = cx = cy = np.zeros(1)
    px, py = cx.mean() * fps * 100, cy.mean() * fps * 100      # % of frame width/height per second
    jitter = float(np.hypot(np.diff(cx).std() if len(cx) > 2 else 0, np.diff(cy).std() if len(cy) > 2 else 0) * 100)
    cam = []
    if abs(px) > 4:
        cam.append("picture slides right" if px > 0 else "picture slides left")
    if abs(py) > 4:
        cam.append("picture slides down" if py > 0 else "picture slides up")
    if jitter > 0.9:
        cam.append("shaky")
    k = max(1, round(fps * 0.2))
    sm = np.convolve(m, np.ones(k) / k, "same")
    act = float(np.percentile(m, 75))
    e = max(1, round(fps * 0.25))
    return dict(camera=", ".join(cam) or "steady", pan=round(float(px), 1), tilt=round(float(py), 1), jitter=round(jitter, 2),
                motion=round(act, 2), level="still" if act < 0.8 else "gentle" if act < 2.5 else "active" if act < 6 else "busy",
                peak_i=int(a + 1 + np.argmax(sm)) if b - a > 1 else a,
                motion_in=round(float(m[:e].mean()), 2), motion_out=round(float(m[-e:].mean()), 2),
                sharp=round(float(np.median(A["sharp"][a:b])), 1), luma=round(float(A["luma"][a:b].mean() / 2.55), 1),
                blown=round(float(A["blown"][a:b].mean() * 100), 2),
                frozen=int(max((len(r) for r in "".join("1" if x < 0.02 else " " for x in A["diff"][a + 1:b]).split()), default=0)))


def pick(s, A, density):
    """Frames to show for one shot: both ends, an even spread, and the movement peaks."""
    a, b = s["a"], s["b"]
    n = int(np.clip(np.ceil((b - a) / s["fps"] * density), 4, 24))
    n = min(n, b - a)
    idx = set(np.linspace(a, b - 1, n).round().astype(int).tolist())
    m = A["motion"]
    gap = max(2, round(s["fps"] * 0.4))
    order = sorted(range(a + 1, b - 1), key=lambda i: -m[i])
    peaks = []
    for i in order:
        if m[i] < 1.0 or len(peaks) == 3:
            break
        if all(abs(i - p) >= gap for p in peaks):
            peaks.append(i)
    return sorted(idx | set(peaks)), set(peaks)


def fetch(path, want, w, h, fps, start):
    """Decode a set of frame numbers in runs, so long films do not re-seek for every thumbnail."""
    want, got, runs = sorted(want), {}, []
    for i in want:
        if runs and i - runs[-1][-1] < fps * 2:
            runs[-1].append(i)
        else:
            runs.append([i])
    for r in runs:
        need = set(r)
        for k, f in enumerate(frames(path, w, h, max(0, start + (r[0] - 0.5) / fps), (r[-1] - r[0] + 1.6) / fps)):
            if r[0] + k in need:
                got[r[0] + k] = f.copy()
    blank = np.zeros((h, w, 3), np.uint8)
    return {i: got.get(i, blank) for i in want}


def pages(blocks, width, out, name, limit=1800):
    """Stack image strips into pages small enough to be read at full detail."""
    files, cur, y = [], [], 0

    def flush():
        if cur:
            im = Image.new("RGB", (width, sum(b.height for b in cur)), BG)
            yy = 0
            for b in cur:
                im.paste(b, (0, yy))
                yy += b.height
            p = os.path.join(out, f"{name}_{len(files) + 1:02d}.jpg")
            im.save(p, quality=88)
            files.append(p)
    for b in blocks:
        if cur and y + b.height > limit:
            flush()
            cur, y = [], 0
        cur.append(b)
        y += b.height
    flush()
    return files


def strip(items, cols, w, h, title):
    """items: (image, caption, highlight, eye point or None)"""
    rows = -(-len(items) // cols)
    im = Image.new("RGB", (cols * (w + 4), 24 + rows * (h + 4) + 6), BG)
    d = ImageDraw.Draw(im)
    label(d, (4, 3), title, 15, box=None)
    for k, (f, cap, hot, eye) in enumerate(items):
        x, y = k % cols * (w + 4), 24 + k // cols * (h + 4)
        im.paste(Image.fromarray(f), (x, y))
        if hot:
            d.rectangle((x, y, x + w - 1, y + h - 1), outline=HOT, width=3)
        if eye is not None:
            ex, ey = x + eye[0] * w, y + eye[1] * h
            d.ellipse((ex - 9, ey - 9, ex + 9, ey + 9), outline=COOL, width=3)
        label(d, (x + 5, y + 4), cap, 13, HOT if hot else FG)
    return im


def sound(path, start, dur):
    sr = 16000
    x = audio(path, sr, start, dur)
    if len(x) < sr // 2:
        return None
    n = int(sr * STEP)
    fr = x[: len(x) // n * n].reshape(-1, n)
    db = 20 * np.log10(np.sqrt((fr ** 2).mean(1)) + 1e-6)
    hop, N = 160, 512
    onset = np.zeros(max(1, (len(x) - N) // hop))
    win, last = np.hanning(N), None
    for i in range(0, len(onset), 4096):                # in blocks, so an hour of sound does not fill memory
        ix = np.arange(N)[None] + hop * np.arange(i, min(i + 4096, len(onset)))[:, None]
        S = np.log1p(50 * np.abs(np.fft.rfft(x[ix] * win, axis=1)))
        D = np.diff(S, axis=0, prepend=S[:1] if last is None else last)
        onset[i:i + len(S)] = np.maximum(D, 0).mean(1)
        last = S[-1:]
    # hits: local peaks of the onset curve
    hits, thr = [], onset.mean() + 1.5 * onset.std()
    for i in range(3, len(onset) - 3):
        if onset[i] > thr and onset[i] == onset[i - 3:i + 4].max() and (not hits or i - hits[-1] > 8):
            hits.append(i)
    hits = np.array(hits) * hop / sr + N / 2 / sr
    # tempo: strongest repeat between 60 and 180 a minute, with how clearly it repeats
    o = onset - onset.mean()
    o = o[: 100 * 180]
    ac = np.fft.irfft(np.abs(np.fft.rfft(o, 2 * len(o))) ** 2)[: len(o)]
    lag = np.arange(33, 101)
    tempo = strength = None
    if len(ac) > 101 and ac[0] > 0:
        k = lag[np.argmax(ac[33:101])]
        tempo, strength = round(6000 / float(k), 1), round(float(ac[k] / ac[0]), 2)
    quiet, q0 = [], None
    for i, v in enumerate(np.r_[db < -45, False]):
        if v and q0 is None:
            q0 = i
        elif not v and q0 is not None:
            if (i - q0) * STEP >= 0.3:
                quiet.append((round(q0 * STEP, 2), round(i * STEP, 2)))
            q0 = None
    cmd = ["ffmpeg", "-nostdin", "-hide_banner", *SAFE, "-ss", f"{start}", "-i", src(path)] + (["-t", f"{dur}"] if dur else [])
    r = subprocess.run(cmd + ["-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    tail = r[r.rfind("Summary:"):]
    val = {}
    for line in tail.splitlines():
        for key, tag in (("I:", "lufs"), ("LRA:", "range"), ("Peak:", "peak")):
            if line.strip().startswith(key):
                val[tag] = line.split(":")[1].split()[0]
    return dict(db=db, hits=hits, tempo=tempo, tempo_strength=strength, quiet=quiet, **val)


def transcribe(path, model, start, dur, lang):
    exe = shutil.which("whisper-cli")
    if not exe:
        return None, "whisper-cli is not installed"
    if not os.path.isfile(os.path.expanduser(model)):
        return None, f"no whisper model at {model}"
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, "a.wav")
        cmd = ["ffmpeg", "-nostdin", "-v", "error", *SAFE, "-ss", f"{start}", "-i", src(path)] + (["-t", f"{dur}"] if dur else [])
        subprocess.run(cmd + ["-map", "0:a:0", "-ac", "1", "-ar", "16000", wav], check=True)
        r = subprocess.run([exe, "-m", os.path.expanduser(model), "-l", lang, "-f", wav, "-oj", "-of", os.path.join(td, "o"), "-np"],
                           capture_output=True, text=True)
        try:
            with open(os.path.join(td, "o.json"), errors="replace") as f:
                d = json.load(f)
        except (OSError, ValueError):
            return None, "whisper failed: " + r.stderr[-200:]
    return [(s["offsets"]["from"] / 1000, s["offsets"]["to"] / 1000, s["text"].strip()) for s in d["transcription"]], None


def rhythm(shots, A, snd, fps, start, out):
    W, H, L = 1880, 620, 60
    n = len(A["motion"])
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    X = lambda i: L + i / n * (W - L - 10)
    longest = max(s["len"] for s in shots)
    label(d, (6, 4), f"Shot length (tallest {longest:.1f} s)", 14, DIM, None)
    for s in shots:
        y = 200 - s["len"] / longest * 165
        d.rectangle((X(s["a"]) + 1, y, X(s["b"]) - 1, 200), fill=HOT if s["len"] < 1 else (96, 112, 128))
        if X(s["b"]) - X(s["a"]) > 16:
            label(d, (X(s["a"]) + 3, 184), str(s["n"]), 11, box=None)
    label(d, (6, 212), "Movement inside the picture", 14, DIM, None)
    m = np.convolve(A["motion"], np.ones(5) / 5, "same")
    top = max(np.percentile(m, 99), 1)
    d.line([(X(i), 390 - min(m[i] / top, 1) * 150) for i in range(0, n, max(1, n // 1800))], fill=COOL, width=2)
    label(d, (6, 402), "Loudness (dots: hits)", 14, DIM, None)
    if snd:
        for i, v in enumerate(snd["db"]):
            x = X(i * STEP * fps)
            if x < W - 10:
                d.line((x, 585, x, 585 - np.clip((v + 60) / 60, 0, 1) * 150), fill=(110, 170, 120))
        for t in snd["hits"]:
            x = X(t * fps)
            d.ellipse((x - 1, 428, x + 1, 430), fill=HOT)
    for s in shots[1:]:
        d.line((X(s["a"]), 230, X(s["a"]), 585), fill=(80, 80, 84))
    for k in range(11):
        label(d, (X(n * k / 10) - (30 if k == 10 else 0), 594), tc(start + n * k / 10 / fps), 12, DIM, None)
    p = os.path.join(out, "rhythm.jpg")
    im.save(p, quality=90)
    return p


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file")
    ap.add_argument("--out", required=True)
    ap.add_argument("--start", type=float, default=0)
    ap.add_argument("--end", type=float)
    ap.add_argument("--density", type=float, default=3, help="frames shown per second of a shot (default 3)")
    ap.add_argument("--cuts", help="JSON list of exact cut times in seconds, instead of detecting them")
    ap.add_argument("--keep", help="JSON list of moments that must not be interrupted")
    ap.add_argument("--burst", type=float, help="show every frame around this time")
    ap.add_argument("--still", type=float, help="one large frame at this time")
    ap.add_argument("--span", type=float, default=1.0)
    ap.add_argument("--whisper", help="path to a whisper.cpp model")
    ap.add_argument("--lang", default="en")
    o = ap.parse_args(argv)
    TROUBLE.clear()
    info, out = probe(o.file), out_dir(o.out)
    fps = info["fps"]
    tall = info["h"] > info["w"]
    cols = 12 if tall else 8
    tw, th = fit(info, 1880 // cols - 4)

    if o.still is not None:
        w, h = fit(info, min(1880 if not tall else 1000, info["w"]))
        p = os.path.join(out, f"still_{o.still:.2f}s.png")
        Image.fromarray(grab(o.file, o.still, w, h, fps)).save(p)
        print(p)
        return
    if o.burst is not None:
        cols = 6 if tall else 4             # larger than the overview, so faces can be read
        tw, th = fit(info, 1880 // cols - 4)
        s0 = max(0, round((o.burst - o.span / 2) * fps))
        fr = [f.copy() for f in frames(o.file, tw, th, max(0, (s0 - .5) / fps), o.span)][:240]
        items = [(f, tc((s0 + i) / fps), False, None) for i, f in enumerate(fr)]
        size = cols * max(1, 1700 // (th + 4))
        blk = [strip(items[i:i + size], cols, tw, th, f"Every frame, {tc((s0 + i) / fps)} on") for i in range(0, len(items), size)]
        print("\n".join(pages(blk, cols * (tw + 4), out, f"burst_{o.burst:.2f}s")))
        return

    dur = (o.end - o.start) if o.end else None
    if dur is not None and dur <= 0:
        die("--end must be after --start")
    A = analyse(o.file, info, o.start, dur)
    n = len(A["diff"])
    trouble = list(dict.fromkeys(TROUBLE))
    due = min(o.end or info["dur"], info["dur"] or 1e9) - o.start
    if due - n / fps > max(.6, .02 * due):
        trouble.append(f"only {n / fps:.2f} s of an expected {due:.2f} s could be read")
    if info["vfr"]:
        trouble.append("variable frame rate: times here are true, but convert it to a constant rate before editing or sound will drift")
    if o.cuts:
        with open(o.cuts) as f:
            given = json.load(f)
        cuts, flashes = sorted({round((float(t) - o.start) * fps) for t in given if 0 < round((float(t) - o.start) * fps) < n}), []
    else:
        cuts, flashes = find_cuts(A, fps)
    for c in (0, *cuts):                 # the jump at a cut is not movement
        A["motion"][c] = A["motion"][min(c + 1, n - 1)]
    edges = [0, *cuts, n]
    shots = []
    for k, (a, b) in enumerate(zip(edges, edges[1:]), 1):
        shots.append(dict(n=k, a=a, b=b, fps=fps, t0=round(o.start + a / fps, 3), t1=round(o.start + b / fps, 3),
                          len=round((b - a) / fps, 3), **describe(A, a, b, fps)))
    snd = sound(o.file, o.start, dur) if info["audio"] else None
    words, why = transcribe(o.file, o.whisper, o.start, dur, o.lang) if o.whisper and snd else (None, None)

    # pages
    want, plan = set(), []
    for s in shots:
        idx, pk = pick(s, A, o.density)
        plan.append((s, idx, pk))
        want |= set(idx)
    step = max(1, round(fps / 8))
    for c in cuts:
        want |= {i for i in (c - 2 * step, c - step, c - 1, c, c + step, c + 2 * step) if 0 <= i < n}
    T = fetch(o.file, want, tw, th, fps, o.start)
    blk = [strip([(T[i], tc(o.start + i / fps), i in pk, None) for i in idx], cols, tw, th,
                 f"Shot {s['n']}   {tc(s['t0'])} to {tc(s['t1'])}   {s['len']:.2f} s   {s['level']}, {s['camera']}") for s, idx, pk in plan]
    shot_pages = pages(blk, cols * (tw + 4), out, "shots")
    joins, blk = [], []
    for k, c in enumerate(cuts):
        ea, eb = A["eye"][c - 1], A["eye"][c]
        jump = float(np.hypot(ea[0] - eb[0], (ea[1] - eb[1]) * info["h"] / info["w"]) * 100)
        t = c / fps
        off = float(snd["hits"][np.argmin(np.abs(snd["hits"] - t))] - t) if snd and len(snd["hits"]) else None
        j = dict(cut=k + 1, time=round(o.start + t, 3), eye_jump=round(jump), hit_offset=None if off is None else round(off, 3),
                 motion_before=shots[k]["motion_out"], motion_after=shots[k + 1]["motion_in"], change=round(float(A["hist"][c]), 2))
        joins.append(j)
        it = [(T[i], ("out " if i < c else "in ") + tc(o.start + i / fps), False, A["eye"][i] if i in (c - 1, c) else None)
              for i in (c - 2 * step, c - step, c - 1, c, c + step, c + 2 * step) if 0 <= i < n]
        blk.append(strip(it, 6, tw, th, f"Cut {k + 1} at {tc(o.start + t)}   shot {k + 1} to {k + 2}   eye moves about {jump:.0f}% of the width"))
    cut_pages = pages(blk, 6 * (tw + 4), out, "cuts") if blk else []
    chart = rhythm(shots, A, snd, fps, o.start, out)

    # report
    L = [s["len"] for s in shots]
    flags = [f"FILE PROBLEM: {x}." for x in trouble]
    if len(L) > 3 and np.std(L) / np.mean(L) < 0.25:
        flags.append("Shot lengths are nearly equal. That reads as a slideshow; vary the holds.")
    short = sum(x < 1 for x in L)
    if len(L) > 5 and short / len(L) > 0.4:
        flags.append(f"{short} of {len(L)} shots are under one second. Check that any of them can be felt.")
    offs = [j["hit_offset"] for j in joins if j["hit_offset"] is not None]
    if len(offs) > 7 and np.mean(np.abs(offs) < 0.05) > 0.8:
        flags.append("Over 80% of cuts land exactly on a sound hit. That can feel mechanical.")
    for i in flashes:
        flags.append(f"Flash or stray frame at {tc(o.start + i / fps)}.")
    for s in shots:
        if s["frozen"] > max(3, fps / 4):
            flags.append(f"Shot {s['n']}: picture frozen for {s['frozen'] / fps:.2f} s (a hold, a title, or repeated frames).")
        if s["luma"] < 1.5:
            flags.append(f"Shot {s['n']}: black.")
        if s["len"] < 0.12:
            flags.append(f"Shot {s['n']} at {tc(s['t0'])} lasts {s['b'] - s['a']} frame(s).")
    for j in joins:
        if j["change"] < 0.18:
            flags.append(f"Cut {j['cut']} at {tc(j['time'])}: both sides look alike, possible jump cut.")
    if o.keep:
        with open(o.keep) as f:
            keep = json.load(f)
            for k in keep:
                if "file" in k:
                    die("--keep needs times in this film; these are source times. Convert them: resolve_crew.py check EDIT.json --keep ... --film-keep ...")
                if k["to"] > o.start + n / fps + .05 or k["from"] < o.start - .05:
                    flags.append(f"NOT CHECKED: {k['what']} ({tc(k['from'])}-{tc(k['to'])}) is outside what was read.")
                hit = [j for j in joins if k["from"] + .5 / fps < j["time"] < k["to"] - .5 / fps]
                if hit:
                    flags.append(f"PROTECTED MOMENT INTERRUPTED: {k['what']} ({tc(k['from'])}-{tc(k['to'])}) has a cut at "
                                 + ", ".join(tc(j["time"]) for j in hit) + ". Justify it to the director or remove it.")
    md = [f"# Watch report: {os.path.basename(o.file)}", "",
          f"{info['w']}x{info['h']}, {fps:.3f} fps, {n / fps:.2f} s analysed, {n} frames, " + ("all of them read." if not trouble else "but see the file problem below."),
          f"{len(shots)} shots. Average {np.mean(L):.2f} s, middle {np.median(L):.2f} s, longest {max(L):.2f} s, {short} under 1 s.", ""]
    if snd:
        md.append(f"Sound: {snd.get('lufs', '?')} LUFS, range {snd.get('range', '?')} LU, true peak {snd.get('peak', '?')} dB. "
                  + (f"Repeat near {snd['tempo']} a minute (can be half or double the real tempo)." if (snd["tempo_strength"] or 0) >= .4 else ""))
        if snd["quiet"]:
            md.append("Quiet: " + ", ".join(f"{tc(o.start + a)}-{tc(o.start + b)}" for a, b in snd["quiet"][:20]))
    else:
        md.append("No usable sound.")
    if o.keep:
        md.append(f"Moments that must play whole: {len(keep)} checked.")
    if not words:
        md.append("Speech was not checked: nothing here says whether anyone is speaking. Say so, and ask the owner.")
    md += ["", "## Look at these pages, in this order", *[f"- {p}" for p in [chart, *shot_pages, *cut_pages]], "",
           "Orange frames are movement peaks. Blue circles are where the eye probably is (an estimate).", "", "## Flags"]
    md += [f"- {f}" for f in flags] or ["- none"]
    md += ["", "## Shots", "| # | in | out | s | movement | camera | busiest at | brightness | blown % | sharpness |", "|" + "---|" * 10]
    md += [f"| {s['n']} | {tc(s['t0'])} | {tc(s['t1'])} | {s['len']:.2f} | {s['level']} {s['motion']} | {s['camera']} | "
           f"{tc(o.start + s['peak_i'] / fps)} | {s['luma']:.0f} | {s['blown']:.1f} | {s['sharp']:.0f} |" for s in shots]
    if joins:
        md += ["", "## Cuts", "| # | at | eye jump % | movement out > in | nearest hit |", "|" + "---|" * 5]
        md += [f"| {j['cut']} | {tc(j['time'])} | {j['eye_jump']} | {j['motion_before']} > {j['motion_after']} | "
               f"{'' if j['hit_offset'] is None else format(j['hit_offset'] * 1000, '+.0f') + ' ms'} |" for j in joins]
    if words:
        md += ["", "## Words (machine transcript, check names, accents and timing by ear or waveform)"]
        md += [f"- {tc(o.start + a)}-{tc(o.start + b)} {t}" for a, b, t in words]
    elif why:
        md += ["", f"No transcript: {why}."]
    md += ["", "## Limits", "- Dissolves and fades are not detected as cuts; pass --cuts from the timeline when it exists.",
           "- Movement, eye position and tempo are measurements to direct attention, not judgements of quality.",
           "- Performance, emotion and how the sound feels still need a video-and-audio model or a person."]
    with open(os.path.join(out, "watch.md"), "w") as f:
        f.write("\n".join(md) + "\n")
    save_json(os.path.join(out, "watch.json"), dict(file=os.path.abspath(o.file), info=info, start=o.start, shots=shots, cuts=joins, flags=flags,
              sound={k: v for k, v in (snd or {}).items() if k != "db"}, words=words, pages=[chart, *shot_pages, *cut_pages]))
    print(os.path.join(out, "watch.md"))


if __name__ == "__main__":
    main()
