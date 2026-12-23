import numpy as np
import pytest
from conftest import H, W, write
from crewlib import frames, probe
from sky import main


def scene(i, clipped=False):
    y = np.linspace(0, 1, H)[:, None]
    f = np.dstack([(110 + 80 * y) * np.ones((1, W)), (150 + 60 * y) * np.ones((1, W)), (215 + 20 * y) * np.ones((1, W))])
    if clipped:
        f[:] = 255
    r = np.random.default_rng(5)
    f[220:] = np.kron(r.random((14, 64)), np.ones((10, 10)))[:, :, None] * (60, 110, 40) + 20       # ground
    x = 60 + 3 * i
    f[90:260, x:x + 80] = (240, 240, 238)                                                           # white dress crossing the sky line
    f[90:260, x:x + 6] = f[90:260, x + 74:x + 80] = (120, 100, 90)
    f[90:96, x:x + 80] = (90, 60, 45)
    f = f + np.random.default_rng(i).normal(0, 2, f.shape)
    truth = np.zeros((H, W), bool)
    truth[:220] = True
    truth[90:260, x:x + 80] = False
    return np.clip(f, 0, 255).astype(np.uint8), truth


def test_mask_matches_truth_and_holds_steady(tmp_path):
    fr = [scene(i) for i in range(36)]
    r = main([write(tmp_path / "s.mp4", [f for f, _ in fr]), "--out", str(tmp_path / "o")])
    m = list(frames(r["matte"], W, H))
    assert len(m) == 36 == r["frames"] and abs(probe(r["matte"])["fps"] - 24) < .01
    for i in (0, 17, 35):
        a, t = m[i][..., 0] > 127, fr[i][1]
        assert (a & t).sum() / (a | t).sum() > .93
    assert r["flicker"] < .3 and "detail is there" in r["verdict"]


def test_admits_when_the_sky_is_gone(tmp_path):
    p = write(tmp_path / "s.mp4", [scene(i, True)[0] for i in range(12)])
    assert "gone" in main([p, "--out", str(tmp_path / "o")])["verdict"]


def test_refuses_when_there_is_no_sky(tmp_path):
    r = np.random.default_rng(1)
    f = (np.kron(r.random((H // 10, W // 10)), np.ones((10, 10)))[..., None] * (200, 120, 60)).astype(np.uint8)
    with pytest.raises(SystemExit):
        main([write(tmp_path / "s.mp4", [f] * 12), "--out", str(tmp_path / "o")])


def test_flat_white_is_not_called_detail(tmp_path):
    def f(i):
        a = scene(i)[0].copy()
        a[:85] = 236
        a[85:220][(a[85:220, :, 2] > 200) & (a[85:220, :, 0] < 200)] = 236
        return a
    r = main([write(tmp_path / "s.mp4", [f(i) for i in range(12)]), "--out", str(tmp_path / "o")])
    assert "flat white" in r["verdict"]
