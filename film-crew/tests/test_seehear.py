import os
import stat

import pytest
import seehear


def fake(tmp_path, monkeypatch, body):
    p = tmp_path / "mlx_vlm.generate"
    p.write_text("#!/usr/bin/env python3\nimport sys,os\nv=sys.argv\n" + body)
    p.chmod(p.stat().st_mode | stat.S_IEXEC)
    monkeypatch.setenv("PATH", f"{tmp_path}:{os.environ['PATH']}")


def test_passes_a_real_clip_offline(film, tmp_path, monkeypatch, capsys):
    fake(tmp_path, monkeypatch, "f=v[v.index('--video')+1]\nassert os.path.getsize(f)>500 and os.environ['HF_HUB_OFFLINE']=='1'\nprint('he turns')")
    seehear.main([film["path"], "--start", "2.6", "--end", "4.4", "--model", "m"])
    out = capsys.readouterr().out
    assert out.count("he turns") == 2 and "BACKWARDS" in out


def test_selftest_catches_a_model_blind_to_time(tmp_path, monkeypatch, capsys):
    fake(tmp_path, monkeypatch, "print('red green blue')")
    with pytest.raises(SystemExit) as e:
        seehear.main(["--selftest", "--model", "m"])
    assert e.value.code == 1 and "FAIL" in capsys.readouterr().out


def test_refuses_long_clips(film):
    with pytest.raises(SystemExit):
        seehear.main([film["path"], "--start", "0", "--end", "40", "--model", "m"])
