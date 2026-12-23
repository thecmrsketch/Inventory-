#!/usr/bin/env python3
"""Ask a video model that runs on this Mac what happens in ONE shot: real moving picture, and sound with an omni model.

  seehear.py film.mp4 --start 12.2 --end 17.5 --model mlx-community/Qwen3.8-27B-4bit
  seehear.py film.mp4 --start 12.2 --end 17.5 --model ... --ask "Does the hug finish before the end?"
  seehear.py film.mp4 --start 12.2 --end 17.5 --hear mlx-community/Qwen3-Omni-30B-A3B-Instruct-4bit
  seehear.py --selftest --model ...      does this model really see order in time? run once per model

Uses mlx-vlm, which must already be installed (ask the owner before installing it or downloading a model).
Nothing is uploaded: the model is made to run offline, so it must have been downloaded beforehand.
Treat answers as a second witness. The best models still miss most sub-second events; never cut or reject on this alone.
"""
import argparse
import os
import shutil
import subprocess
import tempfile

from crewlib import *

LOOK = ("List every visible action in order, with start and end second. Then say in one line what changes between the start and the end, "
        "and whether any action is unfinished at the end. Describe people by clothing, not identity. If you are unsure, say 'not sure'. Do not guess sounds.")
HEAR = "What do you hear, in order, with rough seconds? Speech (which language), laughter, cheering, crying, singing, music, noise. Say how it feels: calm, tense, joyful. Say 'not sure' when unsure."


def ask(model, prompt, video=None, wav=None, fps=4.0, tokens=500):
    exe = shutil.which("mlx_vlm.generate")
    if not exe:
        die("mlx-vlm is not installed on this Mac. Ask the owner first, then: pip install -U mlx-vlm")
    cmd = [exe, "--model", model, "--max-tokens", str(tokens), "--temperature", "0", "--prompt", prompt]
    cmd += ["--video", video, "--fps", str(fps)] if video else []
    cmd += ["--audio", wav] if wav else []
    r = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, "HF_HUB_OFFLINE": "1", "HF_HUB_DISABLE_TELEMETRY": "1"})
    if r.returncode:
        die("the model did not run: " + (r.stderr.strip()[-400:] or "no message") + "\n(If it says the model is missing, the owner has to approve the download first.)")
    return r.stdout.strip()


def cut(path, start, dur, td, reverse=False):
    v = os.path.join(td, "r.mp4" if reverse else "f.mp4")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *SAFE, "-ss", f"{start}", "-i", src(path), "-t", f"{dur}", "-an", "-vf",
                    "scale='min(960,iw)':-2,format=yuv420p" + (",reverse" if reverse else ""), "-c:v", "libx264", "-crf", "18", "file:" + v], check=True)
    return v


def selftest(model, fps):
    """Red, green, blue, played both ways. A model that gives the same order twice is not seeing time."""
    with tempfile.TemporaryDirectory() as td:
        got = []
        for order in (("red", "lime", "blue"), ("blue", "lime", "red")):
            v = os.path.join(td, order[0] + ".mp4")
            src3 = sum((["-f", "lavfi", "-t", "1.5", "-i", f"color={c}:s=640x360:r=24"] for c in order), [])
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *src3, "-filter_complex", "concat=n=3:v=1:a=0", "-pix_fmt", "yuv420p", v], check=True)
            a = ask(model, "The whole picture changes colour. Name the colours in the order they appear. Answer with three words only.", v, fps=fps, tokens=40).lower()
            pos = {c: a.rfind(c) for c in ("red", "green", "blue")}
            got.append([c for c in sorted(pos, key=pos.get) if pos[c] >= 0])
        ok = got == [["red", "green", "blue"], ["blue", "green", "red"]]
        print("PASS: this model sees order in time" if ok else f"FAIL: answered {got}. Do not use this model for anything about movement")
        return ok


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file", nargs="?")
    ap.add_argument("--start", type=float, default=0)
    ap.add_argument("--end", type=float)
    ap.add_argument("--model")
    ap.add_argument("--hear", help="omni model for the sound")
    ap.add_argument("--ask")
    ap.add_argument("--fps", type=float, default=4)
    ap.add_argument("--selftest", action="store_true")
    o = ap.parse_args(argv)
    if o.selftest:
        raise SystemExit(0 if selftest(o.model or die("--model is needed"), o.fps) else 1)
    if not o.file or not (o.model or o.hear):
        die("give a file and --model and/or --hear")
    info = probe(o.file)
    dur = (o.end or info["dur"]) - o.start
    if not 0 < dur <= 30:
        die("ask about one shot at a time, up to 30 seconds; answers fall apart on longer clips")
    with tempfile.TemporaryDirectory() as td:
        if o.model:
            print("SEEN\n" + ask(o.model, o.ask or LOOK, cut(o.file, o.start, dur, td), fps=o.fps))
            print("\nPLAYED BACKWARDS (should be the same actions in reverse; if not, treat the first answer as a guess)\n"
                  + ask(o.model, LOOK, cut(o.file, o.start, dur, td, True), fps=o.fps))
        if o.hear:
            if not info["audio"]:
                die("this file has no sound")
            w = os.path.join(td, "a.wav")
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *SAFE, "-ss", f"{o.start}", "-i", src(o.file), "-t", f"{dur}", "-map", "0:a:0", "-ac", "1", "-ar", "16000", w], check=True)
            print("\nHEARD\n" + ask(o.hear, o.ask or HEAR, wav=w))


if __name__ == "__main__":
    main()
