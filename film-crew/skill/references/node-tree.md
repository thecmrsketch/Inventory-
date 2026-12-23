# The crew's node tree: build once by hand, then scripts fill it in

Resolve's scripting cannot add nodes, but it can find a node by its label and set values on it. So one person builds this tree once, about 30 to 45 minutes, saves it as a `.drx`, and the colorist applies and drives it on every shot. Nothing here has been run on a live Resolve yet: do the five tests at the bottom before using it on a film.

## Project settings
- Color science **DaVinci YRGB** (not Color Managed, so the raw controls stay available and CineDream works).
- Timeline colour space **DaVinci WG / Intermediate**, output **Rec.709 Gamma 2.4**. Never change the timeline space after grading starts.
- A film already graded another way stays as it is. Moving it to this tree is the owner's decision, because every shot has to be regraded.

## The tree
Labels must be typed exactly, each used once per clip.

| Level | Label | What is in it | Who drives it |
|---|---|---|---|
| Group pre-clip | `IN` | Color Space Transform: this camera's log → DaVinci Wide Gamut / Intermediate, no tone mapping | fixed, one per camera |
| Clip 1 | `NR` | Temporal noise reduction. **Off** | `enable` |
| Clip 2 | `BAL` | Empty node, right-click > Gamma > **Linear**. Exposure and white balance as gain | `cdl` slope |
| Clip 3 | `TONE` | Contrast, pivot **0.336**; soft toe and shoulder. Start near 1.0 | by hand, or saved variants |
| Clip 4 | `SAT` | Empty node | `cdl` sat |
| Clip, parallel | `SKIN` | Small hue narrowing. **Off** | `enable` |
| Clip, parallel | `GREEN` | Foliage qualifier, small. **Off** | `enable` |
| Clip, parallel | `SKY` | Key (or external matte into the key input) × soft gradient window, minus skin; gain down first. **Off** | matte + `enable` + `cdl` |
| Clip, parallel | `ACCENT` | One colour to protect or quieten. **Off** | `enable` |
| Clip, serial | `SHADE` | Large soft window darkening the surround. **Off** | `enable`, tracked by a person |
| Clip, last | `TRIM` | Empty. Final matching and the director's notes | `cdl` |
| Group post-clip | `SCENE` | Small density or warmth shift shared by a scene | by hand |
| Timeline 1 | `LOOK` | One look only, see below | by hand, or `lut` with the key `"timeline"` |
| Timeline 2 | `OUT` | Color Space Transform: DWG/Intermediate → Rec.709 Gamma 2.4 | fixed |

One group per scene **and** camera (`S03_Z8`), with the same `SCENE` across the cameras of a scene.

**Why this order.** Gain in linear light behaves like opening the iris, so blacks stay down: this is the cure for muddy pictures. Sky, green and skin all read the same clean picture, so changing one never breaks another's key. The look is one decision for the whole film, and exposure is always judged *through* it.

## The look: choose one
| | Look node | `OUT` |
|---|---|---|
| **A. Film Look Creator** (included in Studio) | Works in DaVinci Wide Gamut | On |
| **B. CineDream** | Input profile **DaVinci Wide Gamut**. It outputs finished Rec.709 | **Off**. Two output transforms would ruin the picture |
| **C. A print LUT** (Resolve's Kodak 2383) | Expects Cineon log / Rec.709 in and gives a finished picture: put a transform to that space before it | **Off** |

CineDream's guide asks for a Rec.709 timeline setting and untouched log, so option B with a Wide Gamut input is our inference: run test 5 before trusting it. Whatever is chosen, start weak, and test on the darkest face, a white dress in sun, a night interior, party light and foliage. If two of the five need rescuing, change the look, not the shots.

## Save it
1. Color page > right-click the viewer > Grab Still. Right-click the still > Export > `.drx`, once per camera, named like `crew-tree_zr_v1.drx`.
2. A still from a raw clip can overwrite raw settings on other clips: choose **Preserve Camera Raw settings**.
3. Keep the files in `~/.film-crew/trees/` with a note of the Resolve and CineDream versions. The `.drx` holds clip nodes; keep the group and timeline nodes as PowerGrades as well.

**Finished Rec.709 footage** (old exports, phones): leave out `IN`, `LOOK` and `OUT` and grade lightly, in a separate group and timeline.

## Five tests before the first film
Use a duplicate project and render each result; do not judge from the viewer.
1. `clips` shows every label on a test clip after `drx`.
2. `cdl` slope 2,2,2 on `BAL` makes a grey card one stop brighter, and blacks stay down.
3. The same shot rendered with the tree applied by hand and by script gives the same picture (`measure.py --against`, difference near zero). This also proves whether CineDream survives a `.drx`; if not, use Film Look Creator.
4. `cdl` values appear in a **render**. One report says exported stills can miss them in 21.2.1.
5. Option B only: a grey card and a face through CineDream with the Wide Gamut profile match CineDream fed directly with the camera's log.
