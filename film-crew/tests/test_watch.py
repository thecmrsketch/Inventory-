import json

import numpy as np
import watch


def run(film, tmp_path, *a):
    watch.main([film["path"], "--out", str(tmp_path), *a])
    return json.load(open(tmp_path / "watch.json"))


def test_finds_real_cuts_and_not_the_flash(film, tmp_path):
    r = run(film, tmp_path)
    assert np.allclose([c["time"] for c in r["cuts"]], film["cuts"], atol=.045)
    assert any("Flash" in f for f in r["flags"]) and any("black" in f for f in r["flags"])


def test_describes_movement(film, tmp_path):
    s = run(film, tmp_path)["shots"]
    assert "slides left" in s[0]["camera"]
    assert s[1]["camera"] == "steady" and s[1]["level"] == "still"
    peak = r_time = s[2]["a"] / 24 + (s[2]["peak_i"] - s[2]["a"]) / 24
    assert 3.3 < peak < 3.8, r_time


def test_every_frame_is_read(film, tmp_path):
    r = run(film, tmp_path)
    assert r["shots"][-1]["b"] == film["n"]


def test_exact_cuts_and_range(film, tmp_path):
    (tmp_path / "c.json").write_text("[2.0, 4.5]")
    assert len(run(film, tmp_path, "--cuts", str(tmp_path / "c.json"))["shots"]) == 3
    r = run(film, tmp_path, "--start", "2.6", "--end", "4.4")
    assert len(r["shots"]) == 1 and abs(r["shots"][0]["t0"] - 2.6) < .001


def test_sound_hits_and_tempo(film, tmp_path):
    s = run(film, tmp_path)["sound"]
    assert abs(s["tempo"] - 120) < 3 or abs(s["tempo"] - 60) < 2
    assert min(abs(h - 1.0) for h in s["hits"]) < .06


def test_burst_shows_every_frame(film, tmp_path, capsys):
    watch.main([film["path"], "--out", str(tmp_path), "--burst", "3.5", "--span", "0.5"])
    assert "burst_" in capsys.readouterr().out


def test_not_a_file_is_refused(tmp_path):
    import pytest
    for bad in ("http://example.com/x.mp4", "concat:/etc/passwd", "-version"):
        with pytest.raises(SystemExit):
            watch.main([bad, "--out", str(tmp_path)])


def test_playlist_cannot_reach_the_network(tmp_path):
    import pytest
    p = tmp_path / "x.m3u8"
    p.write_text("#EXTM3U\n#EXTINF:5,\nhttp://127.0.0.1:9/a.ts\n#EXT-X-ENDLIST\n")
    with pytest.raises(SystemExit):
        watch.main([str(p), "--out", str(tmp_path)])


def test_warns_when_a_protected_moment_is_cut(film, tmp_path):
    (tmp_path / "k.json").write_text('[{"from":1.0,"to":2.2,"what":"countdown"},{"from":2.6,"to":4.4,"what":"vow"}]')
    f = [x for x in run(film, tmp_path, "--keep", str(tmp_path / "k.json"))["flags"] if "PROTECTED" in x]
    assert len(f) == 1 and "countdown" in f[0]
