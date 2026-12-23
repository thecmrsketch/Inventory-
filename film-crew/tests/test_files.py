"""Damaged files, phone footage and existing files."""
import json
import os
import subprocess

import pytest
import sky
import watch
from conftest import FPS, H, W, texture, write
from crewlib import probe


def test_damaged_file_is_never_called_fully_read(tmp_path):
    good = write(tmp_path / "g.mp4", [texture(k % 5, (1, .8, .6))[:, :W] for k in range(120)])
    whole = str(tmp_path / "w.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-i", good, "-c", "copy", "-movflags", "+faststart", whole], check=True)
    cut = tmp_path / "half.mp4"
    b = open(whole, "rb").read()
    cut.write_bytes(b[: len(b) // 2])
    watch.main([str(cut), "--out", str(tmp_path / "o")])
    md = open(tmp_path / "o" / "watch.md").read()
    assert "FILE PROBLEM" in md and "all of them read" not in md
    watch.main([whole, "--out", str(tmp_path / "p")])
    assert "FILE PROBLEM" not in open(tmp_path / "p" / "watch.md").read()


def test_phone_footage_keeps_true_times(tmp_path):
    a, b = (write(tmp_path / f"{k}.mp4", [texture(k, c)[:, :W]] * 48) for k, c in ((1, (1, .5, .4)), (2, (.4, .7, 1))))
    out = str(tmp_path / "v.mp4")       # 2 s with every frame, then 2 s with one frame in four; the cut is at 2.0
    subprocess.run(["ffmpeg", "-v", "error", "-i", a, "-i", b, "-filter_complex",
                    "[0:v][1:v]concat=n=2,select='lt(t,2)+not(mod(n,4))'", "-fps_mode", "vfr", "-c:v", "libx264", out], check=True)
    assert probe(out)["vfr"]
    watch.main([out, "--out", str(tmp_path / "o")])
    d = json.load(open(tmp_path / "o" / "watch.json"))
    assert [round(c["time"], 1) for c in d["cuts"]] == [2.0] and any("variable" in f for f in d["flags"])


def test_mask_never_replaces_a_file(tmp_path):
    f = write(tmp_path / "matte.mov", [texture(1, (1, 1, 1))[:, :W]] * 12)
    before = open(f, "rb").read()
    with pytest.raises(SystemExit):
        sky.main([f, "--out", str(tmp_path), "--sky", "0,0,1,.3"])
    assert open(f, "rb").read() == before


def test_reports_are_private(tmp_path):
    f = write(tmp_path / "a.mp4", [texture(1, (1, 1, 1))[:, :W]] * 24)
    watch.main([f, "--out", str(tmp_path / "o")])
    assert os.stat(tmp_path / "o" / "watch.md").st_mode & 0o077 == 0
