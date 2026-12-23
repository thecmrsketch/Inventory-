#!/usr/bin/env python3
"""The crew's hands inside DaVinci Resolve Studio.

Safety rule, enforced here and not left to memory: commands that change something only work on timelines whose
name starts with "Crew - ". The owner's timelines can be read and copied, never edited, renamed or deleted.
Take a backup first: every changing command refuses to run without one from the last 12 hours.
Three things reach further than one timeline, because Resolve has no other way: `matte` links a file to the source clip, `render` leaves its
settings on the Deliver page, and `build`, `stills` and `render` switch the open timeline. Nobody should touch Resolve while they run.

  resolve_crew.py info                                   project, colour settings, timelines
  resolve_crew.py backup --dir backups/                  save the project as a .drp file
  resolve_crew.py copy "Trailer" "Crew - Trailer v2"     work on a copy
  resolve_crew.py clips "Crew - Trailer v2" clips.json   every clip: where it sits, source file, nodes, versions
  resolve_crew.py cuts "Crew - Trailer v2" cuts.json     exact cut times for: watch.py --cuts
  resolve_crew.py check edit.json --fps 23.976 [--keep keep.json --film-keep film_keep.json]   test an edit list, no Resolve needed
  resolve_crew.py build "Crew - Trailer v3" edit.json [--dry]   build a NEW timeline from an edit list
  resolve_crew.py enable "Crew - Trailer v2" on.json     switch labelled nodes on or off per clip
  resolve_crew.py polish "Crew - Trailer v2" polish.json fades, sound level, framing, speed, transitions (Resolve 21.1+)
  resolve_crew.py matte /path/a.mov sky/matte.mov        attach a mask file to a source clip, for the SKY node
  resolve_crew.py cdl "Crew - Trailer v2" balance.json   set slope/offset/power/saturation per clip on one node
  resolve_crew.py lut "Crew - Trailer v2" luts.json      set a LUT per clip on one node
  resolve_crew.py drx "Crew - Trailer v2" tree.drx --clips 1,2,3     put a saved node tree on clips (replaces their grade)
  resolve_crew.py version "Crew - Trailer v2" "matched"  start a new local grade version on every clip; name it after the stage about to begin
  resolve_crew.py notes "Crew - Trailer v2" notes.json   put review notes on the timeline as markers
  resolve_crew.py stills "Crew - Trailer v2" stills/ --at 1.5,8.2    full-size stills with the grade on
  resolve_crew.py render "Crew - Trailer v2" renders/ NAME --preset "ProRes 422 HQ"     can take long: run it in the background

Every plan file is keyed by clip number from `clips` and must repeat that clip's "start", so a changed timeline is caught instead of the wrong clip
being altered. Run `clips` again after every change to the timeline. Output files must be new .json names; nothing is overwritten.
balance.json = {"3": {"start":7.5, "slope":[1,1,1],"offset":[0,0,0],"power":[1,1,1],"sat":1, "node":"BAL"}}
  or several nodes at once: {"3": {"start":7.5, "BAL":{"slope":[1.1,1.1,1.1]}, "SAT":{"sat":1.08}}}
"node" is a node label (safer) or a number. luts.json = {"3": {"start":7.5,"node":"PRINT","lut":"Folder/name.cube"}}. on.json = {"3": {"start":7.5,"SKY":true}}.
In luts.json and on.json the key "timeline" (no start) means the timeline's own nodes, such as LOOK and OUT.
edit.json = {"like":"Trailer","shots":[{"file":"/path/a.mov","in":4.0,"out":6.5,"at":0.0,"track":1,"kind":"video","why":"..."}]}
  A shot whose sound leads or trails its picture is two entries, one "video" and one "audio", with overlapping sound on different tracks.
  A gap on video track 1 is black. The files must already be in Resolve's media pool.
keep.json = [{"file":"/path/a.mov","from":30.2,"to":33.2,"what":"countdown"}] in seconds of the SOURCE file. `check` finds broken ones and writes
  the same list in film time for watch.py --keep.
  in/out: seconds from the start of the source file. at: seconds on the timeline. kind: video, audio or both. "why" is required.
  "like" names the timeline whose frame rate and size are copied. Speed changes, fades and transitions are added afterwards.
polish.json = {"3": {"start":7.5,"fade_in":6,"fade_out":6,"set":{"ZoomX":1.08},"speed":40,"transition":{"type":"Cross Dissolve","position":"end","duration":12}},
               "a2": {"start":4.0,"volume":-6}}      a2 = the second sound clip in `clips`. Transitions last: Resolve counts them as clips. Fades and durations in frames, speed in %, volume in dB.
Resolve cannot read back a CDL or a node's on/off state, so keep the JSON files: they are the record of the grade. notes.json = [{"t":12.4,"who":"director","must":true,"note":"..."}].
"""
import argparse
import glob
import json
import os
import re
import signal
import sys
import time

PREFIX = "Crew - "
MAC = "/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Scripting/Modules"
MAC_LIB = "/Applications/DaVinci Resolve/DaVinci Resolve.app/Contents/Libraries/Fusion/fusionscript.so"
STAMP = os.path.expanduser("~/.film-crew/last_backup.json")


os.umask(0o077)         # client material: readable by this user only


def die(m):
    print("error:", m, file=sys.stderr)
    raise SystemExit(1)


def connect():
    os.environ.setdefault("RESOLVE_SCRIPT_LIB", MAC_LIB)
    sys.path.append(os.path.join(os.environ.get("RESOLVE_SCRIPT_API", ""), "Modules") if os.environ.get("RESOLVE_SCRIPT_API") else MAC)
    try:
        import DaVinciResolveScript as dvr
    except ImportError:
        die("Resolve's scripting module was not found. Is DaVinci Resolve Studio installed on this computer?")
    r = dvr.scriptapp("Resolve")
    if not r:
        die("cannot reach Resolve. Open it, then set Preferences > System > General > External scripting using = Local")
    return r


def project(r):
    p = r.GetProjectManager().GetCurrentProject()
    return p or die("no project is open")


def timelines(p):
    return {t.GetName(): t for t in (p.GetTimelineByIndex(i) for i in range(1, int(p.GetTimelineCount()) + 1)) if t}


def pick(p, name):
    return timelines(p).get(name) or die(f"no timeline called {name!r}")


def fps(t):
    return float(str(t.GetSetting("timelineFrameRate")).split()[0])


def clips(t, kind="video"):
    """Clips of one kind, bottom track first, numbered from 1. Titles and generators have no source file."""
    out = []
    for tr in range(1, int(t.GetTrackCount(kind) or 0) + 1):
        out += [(tr, c) for c in (t.GetItemListInTrack(kind, tr) or [])]
    return dict(enumerate(out, 1))


def graph(c):
    """Newer versions keep node calls on a graph object; older ones on the clip itself."""
    g = c.GetNodeGraph() if callable(getattr(c, "GetNodeGraph", None)) else None
    return g or c


def uid(x):
    f = getattr(x, "GetUniqueId", None)
    return f() if callable(f) else None


def save(path, data):
    """Plans and lists are only ever written to a new .json file, so a swapped argument cannot wipe footage."""
    if not path.endswith(".json"):
        die(f"{path!r} must end in .json")
    try:
        with open(path, "x") as h:
            json.dump(data, h, indent=1)
    except FileExistsError:
        die(f"{path} already exists; use a new name")


def onto(p, t):
    """Make t the open timeline and prove it: Resolve adds clips to whichever timeline is open."""
    now = p.GetCurrentTimeline() if p.SetCurrentTimeline(t) else None
    if not now or now.GetName() != t.GetName():
        die(f"Resolve would not open {t.GetName()!r}, or somebody switched timelines. Stopped before touching anything else")


def backed_up(p):
    try:
        with open(STAMP) as f:
            s = json.load(f)
        ok = s["project"] == p.GetName() and s.get("id") == uid(p) and time.time() - s["time"] < 12 * 3600 and os.path.getsize(s["file"]) > 0
    except (OSError, ValueError, KeyError):
        ok = False
    if not ok:
        die("no backup of this project from the last 12 hours. Run: backup --dir FOLDER")


def may_change(p, name):
    if not name.startswith(PREFIX):
        die(f"{name!r} belongs to the owner. Copy it first: copy {name!r} '{PREFIX}{name}'")
    backed_up(p)
    t = pick(p, name)
    onto(p, t)
    return t


def own_grade(c, i):
    """A 'remote' grade version is shared with every timeline using that source, the owner's included."""
    f = getattr(c, "GetCurrentVersion", None)
    v = f() if callable(f) else None
    if v and int(v.get("versionType", 0)) == 1:
        die(f"clip {i} uses a remote grade, shared with the owner's timelines. Run `version` first to give this copy its own. Nothing was changed")


def read(path):
    with open(path) as f:
        return json.load(f)


def numbered(t, plan, sound=False):
    v, s, z, f, out = clips(t), clips(t, "audio") if sound else {}, t.GetStartFrame(), fps(t), []
    for k, w in plan.items():
        k, w = str(k), dict(w)
        m = re.fullmatch(r"(a?)(\d+)", k)
        c = (s if m[1] else v).get(int(m[2])) if m else None
        if not c:
            die(f"there is no clip {k}, nothing was changed")
        at = (c[1].GetStart() - z) / f
        if "start" not in w or abs(float(w.pop("start")) - at) > 1.01 / f:
            die(f"clip {k} starts at {at:.3f} s on this timeline and the plan does not say so. Run `clips` again. Nothing was changed")
        if not m[1]:
            own_grade(c[1], k)
        out.append((k, c[1], w))
    return out


def node(c, want, g=None):
    """Node number from a label or a number. Labels must be unique on the clip."""
    g = g or graph(c)
    n = int(g.GetNumNodes() or 0)
    if str(want).isdigit():
        return int(want) if 1 <= int(want) <= n else None
    hit = [k for k in range(1, n + 1) if (g.GetNodeLabel(k) or "").strip().upper() == str(want).strip().upper()]
    return hit[0] if len(hit) == 1 else None


def report(done, failed, what):
    print(f"{what}: {done} done" + (f", FAILED on clips {failed}" if failed else ""))
    if failed:
        raise SystemExit(1)


def info(r, a):
    p = project(r)
    d = dict(resolve=r.GetVersionString(), project=p.GetName(),
             colour={k: p.GetSetting(k) for k in ("colorScienceMode", "colorSpaceTimeline", "colorSpaceTimelineGamma", "colorSpaceOutput", "colorSpaceOutputGamma",
                                                  "videoDataLevels")},
             timelines=[dict(name=n, seconds=round((t.GetEndFrame() - t.GetStartFrame()) / fps(t), 2), fps=fps(t), clips=len(clips(t)),
                             size=f"{t.GetSetting('timelineResolutionWidth')}x{t.GetSetting('timelineResolutionHeight')}",
                             crew=n.startswith(PREFIX)) for n, t in timelines(p).items()])
    print(json.dumps(d, indent=1))


def backup(r, a):
    p = project(r)
    d = os.path.abspath(os.path.expanduser(a.dir))
    os.makedirs(d, exist_ok=True)
    f = os.path.join(d, f"{re.sub(r'[^A-Za-z0-9 _-]', '_', p.GetName())} {time.strftime('%Y-%m-%d %H%M%S')}.drp")
    m = r.GetProjectManager()
    if not m.SaveProject():
        die("Resolve could not save the project")
    if not m.ExportProject(p.GetName(), f) or not os.path.exists(f) or not os.path.getsize(f):
        die("the backup file was not written")
    os.makedirs(os.path.dirname(STAMP), exist_ok=True)
    with open(STAMP, "w") as h:
        json.dump(dict(project=p.GetName(), id=uid(p), file=f, time=time.time()), h)
    print("backup:", f)


def copy(r, a):
    p = project(r)
    if not a.new.startswith(PREFIX):
        die(f"the copy's name must start with {PREFIX!r}")
    if a.new in timelines(p):
        die(f"{a.new!r} already exists; pick a new version name")
    backed_up(p)
    t = pick(p, a.name)
    n = len(clips(t))
    c = t.DuplicateTimeline(a.new)
    if not c or len(clips(c)) != n:
        die("the copy failed or lost clips")
    print(f"copied {n} clips to {a.new!r}")


def list_clips(r, a):
    t = pick(project(r), a.name)
    s, f, out = t.GetStartFrame(), fps(t), []
    for i, (tr, c) in clips(t).items():
        m, g = c.GetMediaPoolItem(), graph(c)
        out.append(dict(n=i, track=tr, name=c.GetName(), start=round((c.GetStart() - s) / f, 3), end=round((c.GetEnd() - s) / f, 3),
                        source=m.GetClipProperty("File Path") if m else None, source_fps=m.GetClipProperty("FPS") if m else None,
                        head=c.GetLeftOffset(), nodes=[g.GetNodeLabel(k) for k in range(1, int(g.GetNumNodes() or 0) + 1)],
                        luts=[g.GetLUT(k) for k in range(1, int(g.GetNumNodes() or 0) + 1)], versions=c.GetVersionNameList(0)))
    for i, (tr, c) in clips(t, "audio").items():
        m = c.GetMediaPoolItem()
        out.append(dict(n=f"a{i}", track=tr, name=c.GetName(), start=round((c.GetStart() - s) / f, 3), end=round((c.GetEnd() - s) / f, 3),
                        source=m.GetClipProperty("File Path") if m else None))
    save(a.file, out)
    print(f"{len(out)} clips written to {a.file}")


def cuts(r, a):
    t = pick(project(r), a.name)
    s, f = t.GetStartFrame(), fps(t)
    x = sorted({round((v - s) / f, 5) for _, c in clips(t).values() for v in (c.GetStart(), c.GetEnd())})
    x = [v for v in x if 0 < v < (t.GetEndFrame() - s) / f - 1e-6]
    save(a.file, x)
    print(f"{len(x)} cut times written to {a.file}")


def cdl(r, a):
    t = may_change(project(r), a.name)
    jobs, todo = [], []
    for i, c, v in numbered(t, read(a.file)):
        many = {k: x for k, x in v.items() if isinstance(x, dict)}
        todo += [(i, c, {"node": k, **x}) for k, x in many.items()] if many else [(i, c, v)]
    for i, c, v in todo:
        slope, off, power, sat = v.get("slope", [1, 1, 1]), v.get("offset", [0, 0, 0]), v.get("power", [1, 1, 1]), v.get("sat", 1)
        if not (all(len(x) == 3 for x in (slope, off, power)) and all(.2 <= x <= 5 for x in [*slope, *power]) and all(abs(x) <= .5 for x in off) and 0 <= sat <= 2.5):
            die(f"clip {i}: values out of a sane range, nothing was changed")
        k = node(c, v.get("node", 1)) or die(f"clip {i} has no single node {v.get('node', 1)!r}, nothing was changed")
        j = lambda x: " ".join(f"{float(q):.6f}" for q in x)
        jobs.append((i, c, {"NodeIndex": str(k), "Slope": j(slope), "Offset": j(off), "Power": j(power), "Saturation": f"{float(sat):.4f}"}))
    bad = [i for i, c, m in jobs if not c.SetCDL(m)]
    report(len(jobs) - len(bad), bad, "balance")


def graphs(t, plan):
    """Node graphs for a plan; the key "timeline" is the timeline's own graph."""
    top = plan.pop("timeline", None)
    out = [(i, graph(c), v) for i, c, v in numbered(t, plan)]
    if top is not None:
        out.append(("timeline", t.GetNodeGraph() or die("this timeline has no nodes of its own"), top))
    return out


def lut(r, a):
    p = project(r)
    t = may_change(p, a.name)
    p.RefreshLUTList()
    jobs = [(i, g, node(None, v["node"], g) or die(f"clip {i} has no single node {v['node']!r}, nothing was changed"), v["lut"])
            for i, g, v in graphs(t, read(a.file))]
    bad = [i for i, g, k, f in jobs if not g.SetLUT(k, f) or not g.GetLUT(k)]
    report(len(jobs) - len(bad), bad, "LUT")


def enable(r, a):
    t = may_change(project(r), a.name)
    jobs = [(i, g, node(None, n, g) or die(f"clip {i} has no single node {n!r}, nothing was changed"), bool(on))
            for i, g, v in graphs(t, read(a.file)) for n, on in v.items()]
    bad = sorted({i for i, g, k, on in jobs if not g.SetNodeEnabled(k, on)})
    report(len(jobs) - len(bad), bad, "node switches")


LIMITS = {"fade_in": (0, 480), "fade_out": (0, 480), "volume": (-100, 12), "speed": (5, 400)}
FRAMING = {"Pan": 8000, "Tilt": 8000, "ZoomX": 4, "ZoomY": 4, "RotationAngle": 45, "Opacity": 100, "FlipX": 1, "FlipY": 1}


def polish(r, a):
    p = project(r)
    t = may_change(p, a.name)
    jobs = []
    for k, c, w in numbered(t, read(a.file), sound=True):
        for q, x in w.items():
            if q in LIMITS and not LIMITS[q][0] <= x <= LIMITS[q][1] or q not in (*LIMITS, "set", "transition"):
                die(f"clip {k}: {q}={x!r} is not allowed, nothing was changed")
        for q, x in w.get("set", {}).items():
            if q not in FRAMING or abs(x) > FRAMING[q]:
                die(f"clip {k}: {q}={x!r} is not allowed, nothing was changed")
        jobs.append((k, c, w))
    need = {"fade_in": "SetFades", "fade_out": "SetFades", "volume": "SetProperties", "speed": "SetSpeed", "transition": "AddTransition"}
    lack = {need[q] for _, c, w in jobs for q in w if q in need and need[q] not in dir(c)}
    if lack:
        die(f"this Resolve has no {', '.join(sorted(lack))} (needs Studio 21.1 or newer). Nothing was changed; do it by hand")
    bad = []
    for k, c, w in jobs:
        ok, was = True, (c.GetStart(), c.GetEnd())
        for q, x in w.get("set", {}).items():
            ok &= bool(c.SetProperty(q, x)) and abs(float(c.GetProperty(q)) - x) < .01
        if "speed" in w:
            ok &= bool(c.SetSpeed({"Percentage": w["speed"], "RippleTimeline": False}))
            print(f"clip {k} speed {w['speed']}%: frames {was[0]}-{was[1]} became {c.GetStart()}-{c.GetEnd()}; check its neighbours")
        if "volume" in w:
            ok &= bool(c.SetProperties({"AudioVolume": w["volume"]}))
        if "fade_in" in w or "fade_out" in w:
            ok &= bool(c.SetFades({n: w[q] for q, n in (("fade_in", "FadeIn"), ("fade_out", "FadeOut")) if q in w}))
        if "transition" in w:
            ok &= bool(c.AddTransition({"category": "simple", "alignment": "center", **w["transition"]}))
        if not ok:
            bad.append(k)
    report(len(jobs) - len(bad), bad, "polish")


def pool_clips(p):
    """Every clip in the media pool by file path."""
    todo, found = [p.GetMediaPool().GetRootFolder()], {}
    while todo:
        d = todo.pop()
        todo += d.GetSubFolderList() or []
        for m in d.GetClipList() or []:
            path = m.GetClipProperty("File Path")
            if path:
                found.setdefault(path, m)
    return found


def matte(r, a):
    p, f = project(r), os.path.abspath(a.file)
    if not os.path.isfile(f):
        die(f"no such file: {f}")
    backed_up(p)
    m = pool_clips(p).get(a.clip) or die(f"{a.clip} is not in the media pool")
    if not r.GetMediaStorage().AddClipMattesToMediaPool(m, [f], ""):
        die("Resolve refused the mask file")
    print("mask attached. A person connects it once on the Color page: right-click > Add Matte, into the SKY node's key input")


def check_list(e, f):
    """Everything that can be wrong with an edit list, found before Resolve is touched."""
    S, bad = e.get("shots") or [], []
    for i, s in enumerate(S, 1):
        if not str(s.get("why", "")).strip():
            bad.append(f"shot {i}: no reason given ('why'). If it has no reason, it does not belong")
        if s.get("kind", "video") not in ("video", "audio", "both"):
            bad.append(f"shot {i}: kind must be video, audio or both")
        if not (0 <= s.get("in", -1) < s.get("out", -1)) or s.get("at", -1) < 0:
            bad.append(f"shot {i}: in, out or at is wrong")
    if not S:
        bad.append("no shots")
    if bad:
        return bad
    lanes = {}
    for i, s in enumerate(S, 1):
        for kind in ("video", "audio") if s.get("kind", "video") == "both" else (s.get("kind", "video"),):
            lanes.setdefault((kind, s.get("track", 1)), []).append((round(s["at"] * f), round(s["at"] * f) + round((s["out"] - s["in"]) * f), i))
    for (kind, tr), v in lanes.items():
        v.sort()
        for (a0, a1, i), (b0, b1, j) in zip(v, v[1:]):
            if b0 < a1:
                bad.append(f"shots {i} and {j} overlap on {kind} track {tr} (Resolve would silently drop one)")
            elif kind == "video" and tr == 1 and b0 > a1:
                print(f"note: {(b0 - a1) / f:.2f} s of black between shots {i} and {j}")
    return bad


def kept(e, keep):
    """Which must-play-whole moments survive the edit list, and where they land in the film."""
    bad, film = [], []
    for k in keep:
        use = [s for s in e["shots"] if s["file"] == k["file"] and s["in"] < k["to"] and s["out"] > k["from"]]
        whole = lambda kind: [s for s in use if s.get("kind", "video") in (kind, "both") and s["in"] <= k["from"] + .02 and s["out"] >= k["to"] - .02]
        pic, snd = whole("video"), whole("audio")
        if not use:
            print(f"note: {k['what']} is not in this cut")
        elif pic:
            film.append({"from": round(pic[0]["at"] + k["from"] - pic[0]["in"], 3), "to": round(pic[0]["at"] + k["to"] - pic[0]["in"], 3), "what": k["what"]})
        elif snd:
            print(f"note: {k['what']} plays whole in sound, but the picture cuts away")
        else:
            bad.append(f"PROTECTED MOMENT INTERRUPTED: {k['what']}")
    return bad, film


def check(r, a):
    e = read(a.file)
    bad = check_list(e, a.fps)
    if a.keep and not bad:
        broken, film = kept(e, read(a.keep))
        bad += broken
        if a.film_keep:
            save(a.film_keep, film)
    if bad:
        die("\n  ".join(["this edit list has problems:", *bad]))
    print(f"edit list is sound: {len(e['shots'])} entries")


def build(r, a):
    p, e = project(r), read(a.file)
    if not a.name.startswith(PREFIX):
        die(f"the new timeline's name must start with {PREFIX!r}")
    if a.name in timelines(p):
        die(f"{a.name!r} already exists; every pass gets a new version number")
    like = pick(p, e.get("like") or die('"like" must name an existing timeline'))
    f = fps(like)
    bad = check_list(e, f)
    pool, found = p.GetMediaPool(), pool_clips(p)
    for i, s in enumerate(e.get("shots") or [], 1):
        if s.get("file") not in found:
            bad.append(f"shot {i}: {s.get('file')} is not in the media pool; the owner imports it in Resolve first")
    if bad:
        die("nothing was built:\n  " + "\n  ".join(bad))
    print(f"edit list is sound: {len(e['shots'])} shots")
    if a.dry:
        return
    backed_up(p)
    t = pool.CreateEmptyTimeline(a.name) or die("Resolve would not create the timeline")
    onto(p, t)
    keys = ("timelineFrameRate", "timelineResolutionWidth", "timelineResolutionHeight")
    if any(str(t.GetSetting(k)) != str(like.GetSetting(k)) for k in keys):
        t.SetSetting("useCustomSettings", "1")
        for k in keys:
            t.SetSetting(k, like.GetSetting(k))
    if abs(fps(t) - f) > .01:
        die(f"the new timeline is {fps(t)} fps, not {f}; delete it and set it up by hand")
    z = t.GetStartFrame()
    for kind in ("video", "audio"):
        need = max((s.get("track", 1) for s in e["shots"] if s.get("kind", "video") in (kind, "both")), default=1)
        while int(t.GetTrackCount(kind)) < need:
            if not t.AddTrack(kind):
                die(f"could not add a {kind} track")

    def put(s, last):
        m = found[s["file"]]
        sf = float(m.GetClipProperty("FPS") or f)
        c = dict(mediaPoolItem=m, startFrame=round(s["in"] * sf), endFrame=round(s["out"] * sf) - last, trackIndex=s.get("track", 1),
                 recordFrame=z + round(s["at"] * f))
        if s.get("kind", "video") != "both":
            c["mediaType"] = 1 if s.get("kind", "video") == "video" else 2
        onto(p, t)
        return [x for x in (pool.AppendToTimeline([c]) or []) if x]
    # whether endFrame counts itself has changed between versions, so measure it on a shot with the timeline's own frame rate
    want = lambda s: round((s["out"] - s["in"]) * f)
    same = [s for s in e["shots"] if abs(float(found[s["file"]].GetClipProperty("FPS") or f) - f) < .01]
    first, last = (same or e["shots"])[0], 0
    got = put(first, 0) or die("Resolve refused the first shot")
    if (got[0].GetEnd() - got[0].GetStart()) - want(first) == 1:
        t.DeleteClips(got, False)
        last, got = 1, put(first, 1)
    wrong = []
    for i, s in enumerate(e["shots"], 1):
        x = got if s is first else put(s, last)
        if not x or x[0].GetStart() - z != round(s["at"] * f) or x[0].GetEnd() - x[0].GetStart() != want(s):
            wrong.append(i)
    n, need = len(clips(t)) + len(clips(t, "audio")), sum(2 if s.get("kind") == "both" else 1 for s in e["shots"])
    if n < need:
        die(f"{a.name!r} holds {n} clips, not {need}: Resolve dropped some. Do not use it")
    r.GetProjectManager().SaveProject()
    report(len(e["shots"]) - len(wrong), wrong, f"{a.name!r} built, shots placed")


def drx(r, a):
    t = may_change(project(r), a.name)
    f = os.path.abspath(a.file)
    if not os.path.isfile(f):
        die(f"no such file: {f}")
    c = clips(t)
    for i, (_, x) in c.items():
        if a.clips == "all" or str(i) in a.clips.split(","):
            own_grade(x, i)
    want = list(c) if a.clips == "all" else [int(x) for x in a.clips.split(",")]
    if set(want) - set(c):
        die("unknown clip number")
    bad = []
    for i in want:
        g = graph(c[i][1])
        ok = g.ApplyGradeFromDRX(f, a.keyframes) if callable(getattr(g, "ApplyGradeFromDRX", None)) else t.ApplyGradeFromDRX(f, a.keyframes, c[i][1])
        if not ok:
            bad.append(i)
    report(len(want) - len(bad), bad, "node tree")


def version(r, a):
    t = may_change(project(r), a.name)
    bad = [i for i, (_, c) in clips(t).items() if not c.AddVersion(a.label, 0)]
    report(len(clips(t)) - len(bad), bad, f"version {a.label!r}")


def notes(r, a):
    t = may_change(project(r), a.name)
    f, colour, bad = fps(t), {"director": "Purple", "editor": "Blue", "colorist": "Green"}, []
    N = read(a.file)
    for k, n in enumerate(N):
        at = round(float(n["t"]) * f)
        title = ("MUST: " if n.get("must") else "") + n.get("who", "note")
        if not any(t.AddMarker(at + s, "Red" if n.get("must") else colour.get(n.get("who"), "Yellow"), title, n["note"], 1, "film-crew") for s in range(4)):
            bad.append(k + 1)           # one marker per frame, so neighbours are tried
    report(len(N) - len(bad), bad, "notes")


def stills(r, a):
    p = project(r)
    t, before = pick(p, a.name), p.GetCurrentTimeline()
    if "DF" in str(t.GetSetting("timelineFrameRate")) or str(t.GetSetting("timelineDropFrameTimecode")) == "1":
        die("stills do not work on drop-frame timelines; render a short range instead")
    d = os.path.abspath(a.dir)
    os.makedirs(d, exist_ok=True)
    page = r.GetCurrentPage()
    p.SetCurrentTimeline(t)
    r.OpenPage("color")
    f, s, bad = fps(t), t.GetStartFrame(), []
    try:
        for x in map(float, a.at.split(",")):
            n, b = round(s + x * f), round(f)
            tcode = f"{n // (3600 * b):02d}:{n // (60 * b) % 60:02d}:{n // b % 60:02d}:{n % b:02d}"
            out = os.path.join(d, f"{x:08.3f}.png")
            if not t.SetCurrentTimecode(tcode) or not p.ExportCurrentFrameAsStill(out) or not os.path.exists(out):
                bad.append(x)
    finally:
        if before:
            p.SetCurrentTimeline(before)
        if page:
            r.OpenPage(page)
    report(len(a.at.split(",")) - len(bad), bad, "stills")


def render(r, a):
    p = project(r)
    t = pick(p, a.name)
    if not a.out or re.search(r"[/\\:]", a.out) or a.out.startswith("."):
        die("the file name must not be empty or contain / \\ or :")
    d = os.path.abspath(a.dir)
    os.makedirs(d, exist_ok=True)
    if any(os.path.splitext(x)[0].lower() == a.out.lower() for x in os.listdir(d)):
        die(f"{a.out} already exists in {d}; use a new name")
    if p.IsRenderingInProgress():
        die("Resolve is already rendering something")
    before = p.GetCurrentTimeline()
    try:
        onto(p, t)
        if a.preset not in (p.GetRenderPresetList() or []) or not p.LoadRenderPreset(a.preset):
            die(f"no render preset called {a.preset!r}")
        if not p.SetRenderSettings({"SelectAllFrames": True, "TargetDir": d, "CustomName": a.out}):
            die("Resolve refused the render settings")
        job = p.AddRenderJob() or die("Resolve would not queue the render")
        if not p.StartRendering([job]):
            die("Resolve would not start the render")
        while p.IsRenderingInProgress():
            time.sleep(1)
        st = p.GetRenderJobStatus(job)
        p.DeleteRenderJob(job)
    finally:
        if before:
            p.SetCurrentTimeline(before)
    files = [f for f in glob.glob(os.path.join(glob.escape(d), glob.escape(a.out) + ".*")) if os.path.getsize(f) > 0]
    if int(st.get("CompletionPercentage") or 0) != 100 or st.get("Error") or not files:
        die(f"render did not finish: {st}")
    print("rendered:", files[0], "\nNow watch the file itself; 'Complete' does not prove the picture is right.")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = ap.add_subparsers(dest="cmd", required=True)

    def add(name, fn, *args, **opts):
        q = s.add_parser(name)
        q.set_defaults(fn=fn)
        for x in args:
            q.add_argument(x)
        for k, v in opts.items():
            q.add_argument("--" + k, **v)
    add("info", info)
    add("backup", backup, dir=dict(required=True))
    add("copy", copy, "name", "new")
    add("clips", list_clips, "name", "file")
    add("cuts", cuts, "name", "file")
    add("check", check, "file", fps=dict(type=float, required=True), keep={}, **{"film-keep": {}})
    add("build", build, "name", "file", dry=dict(action="store_true"))
    add("polish", polish, "name", "file")
    add("matte", matte, "clip", "file")
    add("enable", enable, "name", "file")
    add("cdl", cdl, "name", "file")
    add("lut", lut, "name", "file")
    add("drx", drx, "name", "file", clips=dict(required=True), keyframes=dict(type=int, default=0, choices=(0, 1, 2)))
    add("version", version, "name", "label")
    add("notes", notes, "name", "file")
    add("stills", stills, "name", "dir", at=dict(required=True))
    add("render", render, "name", "dir", "out", preset=dict(default="ProRes 422 HQ"))
    a = ap.parse_args(argv)
    a.fn(None if a.fn is check else connect(), a)


if __name__ == "__main__":
    code = 0
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))      # so the owner's timeline is put back if this is stopped
    try:
        main()
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1 if e.code else 0
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(code)          # Resolve's module can hang Python on a normal exit
