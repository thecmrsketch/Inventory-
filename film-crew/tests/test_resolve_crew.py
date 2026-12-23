"""The Resolve calls run against a stand-in here. They still need one run against the real program."""
import json
import time

import pytest
import resolve_crew as rc


class Clip:
    def __init__(s, a, b, nodes=2):
        s.a, s.b, s.nodes, s.cdl, s.luts, s.versions = a, b, nodes, None, {}, ["Version 1"]
    def GetStart(s): return s.a
    def GetEnd(s): return s.b
    def GetName(s): return "c"
    def GetMediaPoolItem(s): return None
    def GetLeftOffset(s): return 0
    def GetNumNodes(s): return s.nodes
    def GetNodeLabel(s, k): return ["BAL", "SKY"][k - 1]
    def SetNodeEnabled(s, k, on): s.on = (k, on); return True
    def GetLUT(s, k): return s.luts.get(k, "")
    def SetLUT(s, k, p): s.luts[k] = p; return True
    def GetVersionNameList(s, k): return s.versions
    def AddVersion(s, n, k): s.versions.append(n); return True
    def SetCDL(s, m): s.cdl = m; return True


class TL:
    def __init__(s, name, clips): s.name, s.c, s.marks = name, clips, {}
    def GetName(s): return s.name
    def GetSetting(s, k): return "24"
    def GetTrackCount(s, k): return 1
    def GetItemListInTrack(s, k, n): return s.c if k == 'video' else []
    def GetStartFrame(s): return 86400
    def GetEndFrame(s): return s.c[-1].b
    def SetSetting(s, k, v): return True
    def AddTrack(s, k): return True
    def DeleteClips(s, x, r): s.c = [c for c in s.c if c not in x]; return True
    def DuplicateTimeline(s, n): t = TL(n, [Clip(c.a, c.b) for c in s.c]); PROJ.t.append(t); return t
    def AddMarker(s, f, *a):
        if f in s.marks: return False
        s.marks[f] = a; return True


class Media:
    def GetClipProperty(s, k): return {"File Path": "/m/a.mov", "FPS": 24.0}[k]


class Pool:
    inclusive = False
    def GetRootFolder(s): return s
    def GetSubFolderList(s): return []
    def GetClipList(s): return [Media()]
    def CreateEmptyTimeline(s, n): t = TL(n, []); PROJ.t.append(t); return t
    def AppendToTimeline(s, L):
        c = L[0]; x = Clip(c["recordFrame"], c["recordFrame"] + c["endFrame"] - c["startFrame"] + s.inclusive)
        PROJ.GetCurrentTimeline().c.append(x); return [x]


class Proj:
    def GetMediaPool(s): return s.pool
    def GetName(s): return "P"
    def GetSetting(s, k): return ""
    def GetTimelineCount(s): return len(s.t)
    def GetTimelineByIndex(s, i): return s.t[i - 1]
    cur = None
    stuck = False
    def GetCurrentTimeline(s): return s.cur or s.t[0]
    def SetCurrentTimeline(s, t):
        if s.stuck: return False
        s.cur = t; return True
    def RefreshLUTList(s): return True
    def SaveProject(s): return True
    def GetCurrentProject(s): return s
    def ExportProject(s, n, f): open(f, "w").write("x"); return True


class Res:
    def GetProjectManager(s): return PROJ
    def GetVersionString(s): return "x"


@pytest.fixture
def run(monkeypatch, tmp_path):
    global PROJ
    PROJ = Proj()
    PROJ.pool = Pool()
    PROJ.t = [TL("Trailer", [Clip(86400, 86448), Clip(86448, 86500)])]
    monkeypatch.setattr(rc, "connect", Res)
    monkeypatch.setattr(rc, "STAMP", str(tmp_path / "s" / "b.json"))
    return lambda *a: rc.main([str(x) for x in a])


START = {"1": 0, "2": 2.0}


def plan(tmp_path, x):
    if isinstance(x, dict) and "shots" not in x:
        x = {k: {"start": START.get(k, 0), **v} for k, v in x.items()}
    (tmp_path / "p.json").write_text(json.dumps(x))
    return tmp_path / "p.json"


def test_owner_timeline_cannot_be_changed(run, tmp_path):
    run("backup", "--dir", tmp_path)
    p = plan(tmp_path, {"1": {"slope": [1.1, 1, 1]}})
    for cmd in (("cdl", "Trailer", p), ("lut", "Trailer", p), ("notes", "Trailer", p), ("version", "Trailer", "x"), ("drx", "Trailer", p, "--clips", "all")):
        with pytest.raises(SystemExit):
            run(*cmd)
    assert all(c.cdl is None and c.versions == ["Version 1"] for c in PROJ.t[0].c) and not PROJ.t[0].marks


def test_needs_a_recent_backup(run, tmp_path):
    with pytest.raises(SystemExit):
        run("copy", "Trailer", "Crew - T")
    p = plan(tmp_path, {"1": {"sat": 1.1}})
    run("backup", "--dir", tmp_path)
    run("copy", "Trailer", "Crew - T")
    run("cdl", "Crew - T", p)
    assert PROJ.t[1].c[0].cdl["Saturation"] == "1.1000" and PROJ.t[0].c[0].cdl is None
    s = json.load(open(rc.STAMP)); s["time"] = time.time() - 13 * 3600
    json.dump(s, open(rc.STAMP, "w"))
    with pytest.raises(SystemExit):
        run("cdl", "Crew - T", p)


def test_bad_plan_changes_nothing(run, tmp_path):
    run("backup", "--dir", tmp_path); run("copy", "Trailer", "Crew - T")
    for bad in ({"1": {"sat": 1.1}, "2": {"slope": [9, 1, 1]}}, {"1": {}, "7": {}}, {"1": {}, "2": {"node": 5}}):
        with pytest.raises(SystemExit):
            run("cdl", "Crew - T", plan(tmp_path, bad))
    assert all(c.cdl is None for c in PROJ.t[1].c)


def test_copy_never_overwrites_and_cuts_are_exact(run, tmp_path):
    run("backup", "--dir", tmp_path)
    run("copy", "Trailer", "Crew - T")
    with pytest.raises(SystemExit):
        run("copy", "Trailer", "Crew - T")
    with pytest.raises(SystemExit):
        run("copy", "Trailer", "Trailer 2")
    run("cuts", "Trailer", tmp_path / "c.json")
    assert json.load(open(tmp_path / "c.json")) == [2.0]


def test_notes_on_the_same_frame_are_all_kept(run, tmp_path):
    run("backup", "--dir", tmp_path); run("copy", "Trailer", "Crew - T")
    run("notes", "Crew - T", plan(tmp_path, [{"t": 1, "who": "director", "note": "a"}, {"t": 1, "who": "director", "must": True, "note": "b"}]))
    assert len(PROJ.t[1].marks) == 2


def test_render_name_cannot_leave_the_folder(run, tmp_path):
    for bad in ("../x", "a/b", ".hidden"):
        with pytest.raises(SystemExit):
            run("render", "Trailer", tmp_path, bad)


def test_nodes_are_found_by_label(run, tmp_path):
    run("backup", "--dir", tmp_path); run("copy", "Trailer", "Crew - T")
    run("cdl", "Crew - T", plan(tmp_path, {"1": {"node": "sky", "sat": 1.2}}))
    assert PROJ.t[1].c[0].cdl["NodeIndex"] == "2"
    run("enable", "Crew - T", plan(tmp_path, {"2": {"SKY": False}}))
    assert PROJ.t[1].c[1].on == (2, False)
    with pytest.raises(SystemExit):
        run("cdl", "Crew - T", plan(tmp_path, {"1": {"node": "LOOK"}}))


def shot(at, i=0.0, o=2.0, **k):
    return {"file": "/m/a.mov", "in": i, "out": o, "at": at, "why": "she turns", **k}


@pytest.mark.parametrize("inclusive", [False, True])
def test_builds_exact_lengths_whichever_way_resolve_counts(run, tmp_path, inclusive):
    PROJ.pool.inclusive = inclusive
    run("backup", "--dir", tmp_path)
    run("build", "Crew - N", plan(tmp_path, {"like": "Trailer", "shots": [shot(0), shot(2, 5, 6.5)]}))
    assert [(c.a - 86400, c.b - 86400) for c in PROJ.t[-1].c] == [(0, 48), (48, 84)]


def test_build_refuses_bad_lists_before_touching_resolve(run, tmp_path, capsys):
    run("backup", "--dir", tmp_path)
    for shots, word in (([shot(0, why="")], "no reason"), ([shot(0), shot(1)], "overlap"), ([shot(0, file="/x")], "media pool"), ([], "no shots")):
        with pytest.raises(SystemExit):
            run("build", "Crew - N", plan(tmp_path, {"like": "Trailer", "shots": shots}))
        assert word in capsys.readouterr().err
    assert len(PROJ.t) == 1


def test_polish_checks_everything_first(run, tmp_path):
    run("backup", "--dir", tmp_path); run("copy", "Trailer", "Crew - T")
    for bad in ({"1": {"volume": 40}}, {"1": {"delete": 1}}, {"9": {"fade_in": 4}}, {"1": {"set": {"ZoomX": 90}}}, {"1": {"fade_in": 4}}):
        with pytest.raises(SystemExit):          # the last one: this stand-in has no SetFades, like an older Resolve
            run("polish", "Crew - T", plan(tmp_path, bad))
    with pytest.raises(SystemExit):
        run("polish", "Trailer", plan(tmp_path, {}))


def test_polish_applies(run, tmp_path, monkeypatch):
    run("backup", "--dir", tmp_path); run("copy", "Trailer", "Crew - T")
    seen = []
    monkeypatch.setattr(Clip, "SetFades", lambda s, d: seen.append(d) or True, raising=False)
    run("polish", "Crew - T", plan(tmp_path, {"1": {"fade_out": 6}}))
    assert seen == [{"FadeOut": 6}]


def test_build_never_lands_in_the_owners_timeline(run, tmp_path, monkeypatch):
    run("backup", "--dir", tmp_path)
    p = plan(tmp_path, {"like": "Trailer", "shots": [shot(0), shot(2), shot(4)]})
    PROJ.stuck = True
    with pytest.raises(SystemExit):
        run("build", "Crew - A", p)
    PROJ.stuck = False
    real, calls = Pool.AppendToTimeline, []

    def meddle(s, L):
        x = real(s, L); calls.append(1); PROJ.cur, PROJ.stuck = PROJ.t[0], True      # somebody clicks another timeline
        return x
    monkeypatch.setattr(Pool, "AppendToTimeline", meddle)
    with pytest.raises(SystemExit):
        run("build", "Crew - B", p)
    assert len(PROJ.t[0].c) == 2 and len(calls) == 1


def test_shared_grades_and_shifted_clips_are_refused(run, tmp_path, monkeypatch):
    run("backup", "--dir", tmp_path); run("copy", "Trailer", "Crew - T")
    with pytest.raises(SystemExit):
        run("cdl", "Crew - T", plan(tmp_path, {"2": {"start": 1.0, "sat": 1.1}}))
    monkeypatch.setattr(Clip, "GetCurrentVersion", lambda s: {"versionName": "V", "versionType": 1}, raising=False)
    for cmd in ("cdl", "lut", "enable"):
        with pytest.raises(SystemExit):
            run(cmd, "Crew - T", plan(tmp_path, {"1": {"node": 1, "lut": "x"}}))
    (tmp_path / "t.drx").write_text("x")
    with pytest.raises(SystemExit):
        run("drx", "Crew - T", tmp_path / "t.drx", "--clips", "all")
    assert PROJ.t[1].c[0].cdl is None and not PROJ.t[1].c[0].luts


def test_lists_never_replace_a_file(run, tmp_path):
    film = tmp_path / "A001.mov"; film.write_text("film")
    old = tmp_path / "old.json"; old.write_text("old")
    for f in (film, old):
        with pytest.raises(SystemExit):
            run("cuts", "Trailer", f)
    assert film.read_text() == "film" and old.read_text() == "old"


def test_check_finds_broken_moments_without_resolve(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(rc, "connect", lambda: pytest.fail("needs no Resolve"))
    keep = tmp_path / "k.json"
    keep.write_text(json.dumps([{"file": "/m/a.mov", "from": 5, "to": 7, "what": "countdown"}]))
    (tmp_path / "ok.json").write_text(json.dumps({"shots": [shot(0), shot(2, 4.5, 8)]}))
    (tmp_path / "no.json").write_text(json.dumps({"shots": [shot(0), shot(2, 4.5, 6)]}))
    rc.main(["check", str(tmp_path / "ok.json"), "--fps", "24", "--keep", str(keep), "--film-keep", str(tmp_path / "f.json")])
    assert json.load(open(tmp_path / "f.json")) == [{"from": 2.5, "to": 4.5, "what": "countdown"}]
    with pytest.raises(SystemExit):
        rc.main(["check", str(tmp_path / "no.json"), "--fps", "24", "--keep", str(keep)])
    assert "INTERRUPTED" in capsys.readouterr().err


def test_one_plan_can_fill_several_nodes(run, tmp_path, monkeypatch):
    run("backup", "--dir", tmp_path); run("copy", "Trailer", "Crew - T")
    seen = []
    monkeypatch.setattr(Clip, "SetCDL", lambda s, m: seen.append((m["NodeIndex"], m["Saturation"])) or True)
    run("cdl", "Crew - T", plan(tmp_path, {"1": {"BAL": {"slope": [1.1, 1, 1]}, "SKY": {"sat": 0.9}}}))
    assert seen == [("1", "1.0000"), ("2", "0.9000")]
