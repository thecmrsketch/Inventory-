"""Shared helpers for the film crew tools. Needs ffmpeg/ffprobe, numpy and Pillow only.

Everything here runs on this computer. Nothing is uploaded.
"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Local files only: a playlist or crafted media file cannot make ffmpeg open the network.
os.umask(0o077)         # client material: readable by this user only
TROUBLE = []            # reading problems, for the reports
SAFE = ["-protocol_whitelist", "file,pipe"]
BG, FG, DIM, HOT, COOL = (18, 18, 20), (236, 236, 236), (130, 130, 136), (255, 176, 60), (96, 180, 255)


def die(msg):
    sys.exit(f"error: {msg}")


def src(path):
    """Absolute 'file:' URL, so a name such as '-x.mp4' or 'concat:...' is only ever a file."""
    p = os.path.abspath(os.path.expanduser(path))
    if not os.path.isfile(p):
        die(f"no such file: {path}")
    return "file:" + p


def out_dir(path):
    p = os.path.abspath(os.path.expanduser(path))
    os.makedirs(p, exist_ok=True)
    return p


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", *SAFE, "-show_streams", "-show_format", "-of", "json", src(path)],
                       capture_output=True, text=True)
    if r.returncode:
        die(f"cannot read {path}: {r.stderr.strip()[:300]}")
    d = json.loads(r.stdout)
    v = next((s for s in d["streams"] if s["codec_type"] == "video"
              and not s.get("disposition", {}).get("attached_pic")), None)
    if not v:
        die(f"no picture in {path}")

    def ratio(s):
        a, _, b = (s or "0/1").partition("/")
        return float(a) / float(b or 1) if float(b or 1) else 0.0

    avg, top = ratio(v.get("avg_frame_rate")), ratio(v.get("r_frame_rate"))
    vfr = bool(avg and top and top <= 240 and abs(top - avg) / avg > .02)       # phones: read at a constant rate so times stay true
    fps = (top if vfr else avg or top) or 25.0
    w, h = int(v["width"]), int(v["height"])
    rot = next((abs(int(x["rotation"])) for x in v.get("side_data_list", []) if "rotation" in x), 0)
    if rot % 180 == 90:
        w, h = h, w
    dur = float(v.get("duration") or d["format"].get("duration") or 0)
    return dict(w=w, h=h, fps=fps, vfr=vfr, dur=dur, codec=v.get("codec_name"), pix=v.get("pix_fmt"),
                range=v.get("color_range", "untagged"), matrix=v.get("color_space", "untagged"),
                transfer=v.get("color_transfer", "untagged"), primaries=v.get("color_primaries", "untagged"),
                audio=any(s["codec_type"] == "audio" for s in d["streams"]))


def fit(info, width):
    return width, max(2, round(width * info["h"] / info["w"] / 2) * 2)


def frames(path, w, h, start=0.0, dur=None, fps=None, flags="area"):
    """Yield RGB uint8 frames. Untagged footage is read as Rec.709, not ffmpeg's Rec.601 guess."""
    info = probe(path)
    m = "bt709" if info["matrix"] in ("untagged", "unknown", "gbr", "reserved") else info["matrix"]
    m = {"bt2020nc": "bt2020", "bt2020c": "bt2020", "bt470bg": "bt601", "smpte170m": "bt601"}.get(m, m)
    vf = f"scale={w}:{h}:flags={flags}:in_color_matrix={m}:out_range=full,format=rgb24"
    if fps or info["vfr"]:
        vf = f"fps={fps or info['fps']:.6f}," + vf
    cmd = ["ffmpeg", "-nostdin", "-v", "error", *SAFE, "-ss", f"{max(0, start):.6f}", "-i", src(path)]
    if dur:
        cmd += ["-t", f"{dur:.6f}"]
    cmd += ["-map", "0:V:0", "-vf", vf, "-fps_mode", "passthrough", "-f", "rawvideo", "-"]
    err = tempfile.TemporaryFile()
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=err, bufsize=w * h * 3 * 4)
    n = w * h * 3
    try:
        while True:
            b = p.stdout.read(n)
            if len(b) < n:
                code = p.wait()
                err.seek(0)
                msg = err.read(4000).decode(errors="replace").strip()
                if code or msg or b:
                    TROUBLE.append(f"{os.path.basename(path)} could not be read cleanly: {(msg or 'ends mid-frame').splitlines()[-1][:160]}")
                break
            yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    finally:
        p.stdout.close()
        p.kill()
        p.wait()
        err.close()


def grab(path, t, w, h, fps=25.0):
    """The frame on screen at time t (the seek lands half a frame early, so rounding cannot skip past it)."""
    for back in (0.5, 1.5, 3.5):
        for f in frames(path, w, h, start=t - back / fps):
            return f
    return np.zeros((h, w, 3), np.uint8)


def audio(path, sr=16000, start=0.0, dur=None):
    cmd = ["ffmpeg", "-nostdin", "-v", "error", *SAFE, "-ss", f"{max(0, start):.6f}", "-i", src(path)]
    if dur:
        cmd += ["-t", f"{dur:.6f}"]
    cmd += ["-map", "0:a:0", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"]
    r = subprocess.run(cmd, capture_output=True)
    return np.frombuffer(r.stdout[: len(r.stdout) // 4 * 4], np.float32)


def tc(t):
    m, s = divmod(max(0.0, t), 60)
    return f"{int(m)}:{s:05.2f}"


def font(size):
    for f in ("/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/Supplemental/Arial.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default(size)


def label(draw, xy, text, size=14, fill=FG, box=(0, 0, 0)):
    f = font(size)
    if box is not None:
        x0, y0, x1, y1 = draw.textbbox(xy, text, font=f)
        draw.rectangle((x0 - 3, y0 - 2, x1 + 3, y1 + 2), fill=box)
    draw.text(xy, text, font=f, fill=fill)


def save_json(path, obj):
    def enc(o):
        if isinstance(o, np.ndarray):
            return o.tolist()
        if isinstance(o, np.generic):
            return o.item()
        raise TypeError(type(o))
    with open(path, "w") as f:
        json.dump(obj, f, indent=1, default=enc)


# ---------- colour ----------
M709 = np.array([[0.4123908, 0.3575843, 0.1804808], [0.2126390, 0.7151687, 0.0721923], [0.0193308, 0.1191948, 0.9505322]])
D65 = np.array([0.9504559, 1.0, 1.0890578])


def lab(rgb, gamma=2.4):
    """Rec.709 display code values 0-1 to CIE Lab (D65), as seen on a gamma 2.4 display."""
    x = (np.clip(np.asarray(rgb, float), 0, 1) ** gamma) @ M709.T / D65
    f = np.where(x > 216 / 24389, np.cbrt(x), (24389 / 27 * x + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def luma(rgb):
    return np.asarray(rgb, float) @ np.array([0.2126, 0.7152, 0.0722])


def cbcr(rgb):
    rgb = np.asarray(rgb, float)
    y = luma(rgb)
    return (rgb[..., 2] - y) / 1.8556, (rgb[..., 0] - y) / 1.5748


def de2000(a, b):
    """CIEDE2000 difference between two Lab colours."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L1, a1, b1, L2, a2, b2 = *a, *b
    C = (np.hypot(a1, b1) + np.hypot(a2, b2)) / 2
    G = .5 * (1 - np.sqrt(C ** 7 / (C ** 7 + 25 ** 7)))
    a1, a2 = a1 * (1 + G), a2 * (1 + G)
    C1, C2 = np.hypot(a1, b1), np.hypot(a2, b2)
    h1, h2 = np.degrees(np.arctan2(b1, a1)) % 360, np.degrees(np.arctan2(b2, a2)) % 360
    dh = 0 if C1 * C2 == 0 else (h2 - h1 + 180) % 360 - 180
    dH = 2 * np.sqrt(C1 * C2) * np.sin(np.radians(dh / 2))
    Lm, Cm = (L1 + L2) / 2, (C1 + C2) / 2
    if C1 * C2 == 0:
        hm = h1 + h2
    elif abs(h1 - h2) <= 180:
        hm = (h1 + h2) / 2
    else:
        hm = (h1 + h2 + (360 if h1 + h2 < 360 else -360)) / 2
    r = np.radians
    T = 1 - .17 * np.cos(r(hm - 30)) + .24 * np.cos(r(2 * hm)) + .32 * np.cos(r(3 * hm + 6)) - .2 * np.cos(r(4 * hm - 63))
    Sl = 1 + .015 * (Lm - 50) ** 2 / np.sqrt(20 + (Lm - 50) ** 2)
    Sc, Sh = 1 + .045 * Cm, 1 + .015 * Cm * T
    Rt = -np.sin(r(60 * np.exp(-((hm - 275) / 25) ** 2))) * 2 * np.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7))
    x, y, z = (L2 - L1) / Sl, (C2 - C1) / Sc, dH / Sh
    return float(np.sqrt(x * x + y * y + z * z + Rt * y * z))


def boxsum(a, r):
    """Mean over a (2r+1) square, edges clamped. Works on HxW or HxWxC."""
    if r < 1:
        return a.astype(np.float64)
    for ax in (0, 1):
        n = a.shape[ax]
        c = np.cumsum(np.concatenate([np.zeros_like(np.take(a, [0], ax), dtype=np.float64), a], ax), ax, dtype=np.float64)
        hi, lo = np.minimum(np.arange(n) + r + 1, n), np.maximum(np.arange(n) - r, 0)
        shape = [1] * a.ndim
        shape[ax] = n
        a = (np.take(c, hi, ax) - np.take(c, lo, ax)) / (hi - lo).reshape(shape)
    return a


__all__ = [n for n in dir() if not n.startswith("_")]
