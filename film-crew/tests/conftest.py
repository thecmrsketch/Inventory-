import os
import subprocess
import sys

import numpy as np
import pytest

TOOLS = os.path.join(os.path.dirname(__file__), "..", "skill", "tools")
sys.path.insert(0, TOOLS)
W, H, FPS = 640, 360, 24


def write(path, frames, sound=None, sr=16000):
    args = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    if sound is not None:
        wav = str(path) + ".f32"
        sound.astype("f4").tofile(wav)
        args += ["-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", wav]
    args += ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
             "-color_trc", "bt709", "-c:v", "libx264", "-crf", "8", "-c:a", "aac", str(path)]
    subprocess.run(args, input=b"".join(f.tobytes() for f in frames), check=True)
    return str(path)


def texture(seed, tint, w=W * 2):
    r = np.random.default_rng(seed)
    a = np.kron(r.random((H // 20, w // 20)), np.ones((20, 20)))
    return np.clip((a[..., None] * 120 + 60) * np.array(tint), 0, 255).astype(np.uint8)


@pytest.fixture(scope="session")
def film(tmp_path_factory):
    """5 shots: pan (2 s), locked (0.5 s), subject moves (2 s, burst at its middle), flash inside a shot (1.5 s), black (0.5 s)."""
    fr = []
    bg = texture(1, (1, .6, .5))
    fr += [bg[:, 4 * i:4 * i + W] for i in range(48)]
    b = texture(2, (.5, .9, 1))[:, :W]
    fr += [b] * 12
    c = texture(3, (.6, 1, .5))[:, :W]
    x = 40
    for i in range(48):
        x += 22 if 22 <= i <= 28 else 1
        f = c.copy()
        f[120:240, x:x + 90] = (250, 240, 230)
        fr.append(f)
    d = texture(4, (.9, .9, .4))[:, :W]
    for i in range(36):
        fr.append(np.full_like(d, 255) if i in (15, 16) else d)
    fr += [np.zeros((H, W, 3), np.uint8)] * 12
    sr = 16000
    n = len(fr) * sr // FPS
    s = np.random.default_rng(0).normal(0, .001, n)
    for t in np.arange(0.5, n / sr, 0.5):
        i = int(t * sr)
        s[i:i + 400] += .6 * np.sin(np.arange(400) * .4) * np.hanning(400)[:len(s[i:i + 400])]
    p = write(tmp_path_factory.mktemp("v") / "film.mp4", fr, s)
    return dict(path=p, n=len(fr), cuts=[2.0, 2.5, 4.5, 6.0])
