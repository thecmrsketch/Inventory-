# Film crew

Three Claude Code agents for film work in DaVinci Resolve Studio, and a skill that runs them in order.

**Creative director** writes the brief → **film editor** cuts → a fresh director watches it cold → **colorist** grades → **creative director** reviews → you decide.

## Install (Mac)
```
cd film-crew && ./install.sh
```
It copies files into `~/.claude` and `~/.film-crew`, keeps any earlier versions, uses no internet and no admin password. Then open a new Claude Code session in the film's folder and type `/film-crew`.

Needs: DaVinci Resolve **Studio** with Preferences > System > General > External scripting using = **Local**; `ffmpeg`; Python 3 with `numpy` and `pillow`. Optional: `whisper-cli` with a model for transcripts, `mlx-vlm` with a local video model.

## What is inside
| | |
|---|---|
| `agents/` | The three agents |
| `skill/SKILL.md` | The running order and house rules |
| `skill/references/` | Research on directing, editing, colour, Resolve, watching video, CineDream and purchases, with sources and what could not be verified |
| `skill/references/node-tree.md` | The grading node tree to build once by hand |
| `skill/tools/watch.py` | Analyses every frame of a film: shots, movement, cuts, rhythm, sound |
| `skill/tools/measure.py` | Measures exposure, casts and skin across a whole shot |
| `skill/tools/sky.py` | Makes a steady sky mask and says whether any detail is left |
| `skill/tools/seehear.py` | Asks a video model on your own Mac about one shot |
| `skill/tools/resolve_crew.py` | Builds, grades and renders in Resolve, on copies only |

## Safety
- Changes only timelines called `Crew - …`, and only with a project backup from the last 12 hours. Both are enforced in code. Three commands reach further, because Resolve offers no other way: `matte` links a mask file to the source clip, `render` leaves its settings on the Deliver page, and building switches the open timeline. Do not click in Resolve while the crew is building or rendering.
- The scripts send nothing anywhere. The agents have no web or connector tools. They do have a terminal, so keep Claude Code's permission prompts on. Pictures and transcripts an agent reads do go to Claude.
- Keep film folders and `~/.film-crew/taste.md` out of public repositories.

## Honest limits
Claude reads pictures and text, not moving video or sound. The tools analyse every frame and lay movement out so it can be read, but musical feel, comic timing and a cracked voice still need your ears. The Resolve script has been tested against a stand-in, not a live Resolve: start on a duplicate project and run the five tests in `node-tree.md`.

Tests: `python3 -m pytest tests`
