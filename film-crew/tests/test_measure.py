import numpy as np
import pytest
from conftest import H, W, write
from crewlib import de2000, lab
from measure import main


def solid(rgb):
    return np.full((H, W, 3), rgb, np.uint8)


def test_lab_and_de2000_against_published_values():
    assert np.allclose(lab([1, 1, 1]), [100, 0, 0], atol=.05)
    # Sharma, Wu, Dalal (2005) test pairs
    for a, b, e in [((50, 2.6772, -79.7751), (50, 0, -82.7485), 2.0425), ((50, 2.5, 0), (73, 25, -18), 27.1492),
                    ((60.2574, -34.0099, 36.2677), (60.4626, -34.1751, 39.4387), 1.2644), ((2.0776, .0795, -1.1350), (.9033, -.0636, -.5514), .9082),
                    ((50, -.001, 2.49), (50, .0011, -2.49), 4.7461)]:
        assert de2000(a, b) == pytest.approx(e, abs=1e-3)


def test_reads_true_values_through_the_codec(tmp_path):
    p = write(tmp_path / "a.mp4", [solid((166, 126, 114))] * 24)
    m = main([p, "--out", str(tmp_path / "o"), "--box", "skin:.4,.4,.1,.1"])["boxes"]["skin"]
    assert np.allclose(m["rgb"], (166, 126, 114), atol=2)
    assert abs(m["from_skin_line"]) < 25


def test_names_a_cast(tmp_path, capsys):
    ramp = np.linspace(20, 240, W)[None, :, None] * np.ones((H, 1, 3))
    green = np.clip(ramp * (.93, 1.03, .95), 0, 255).astype(np.uint8)
    main([write(tmp_path / "g.mp4", [green] * 12), "--out", str(tmp_path / "o")])
    assert "green" in capsys.readouterr().out
    main([write(tmp_path / "n.mp4", [ramp.astype(np.uint8)] * 12), "--out", str(tmp_path / "o")])
    assert "green" not in capsys.readouterr().out


def test_sees_flicker_that_one_frame_hides(tmp_path):
    calm = main([write(tmp_path / "c.mp4", [solid((120, 120, 120))] * 48), "--out", str(tmp_path / "o")])
    jump = main([write(tmp_path / "f.mp4", [solid((120 + 6 * (i % 2),) * 3) for i in range(48)]), "--out", str(tmp_path / "o")])
    assert calm["flicker"] < .1 < .5 < jump["flicker"]


def test_compares_with_reference(tmp_path):
    a, b = write(tmp_path / "a.mp4", [solid((166, 126, 114))] * 8), write(tmp_path / "b.mp4", [solid((190, 130, 90))] * 8)
    r = main([a, "--out", str(tmp_path / "o"), "--box", "skin:.4,.4,.1,.1", "--against", b, "--against-box", "skin:.4,.4,.1,.1"])
    assert r["boxes"]["skin"]["delta_e"] > 8


def test_bad_box_is_refused(tmp_path):
    for b in ("skin:.9,.9,.5,.5", "skin", "skin:a,b,c,d"):
        with pytest.raises(SystemExit):
            main(["x.mp4", "--out", str(tmp_path), "--box", b])
