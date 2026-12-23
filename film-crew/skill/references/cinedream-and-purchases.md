# Tools: CineDream, and whether anything worth buying beats it

Prices and versions were read on 23 December 2026 unless another date is given. Tags: **[verified]** = I opened the source; **[reported]** = secondary source or search snippet; **[judgement]** = my inference. Nothing here was tested inside Resolve: this research ran on a machine without it. Every "do this in Resolve" step needs one trial on a duplicate project.

## 0. The answer first

1. **Buy nothing for the look.** CineDream, Film Look Creator (inside Studio) and Resolve's own tools already cover it. The recorded failures (judging one frame, muddy exposure, orange skin, teal greens) are failures of exposure, matching and checking. A film-emulation plugin fixes none of them. [judgement]
2. **CineDream cannot be operated by an agent like Resolve's own tools.** It has no documented script interface. The realistic route is a small library of saved `.drx` grades, applied by script, with per-shot correction done natively in front. [judgement, from section 1.7]
3. **The only purchases that could change results** are a display check (probe), Neat Video if reception noise defeats Studio's noise reduction, and a *trial* of Colourlab AI for matching. Each is conditional; see section 5.

## 1. CineDream

### 1.1 What it is
- Made by Denver Riddle / Color Grading Central, successor to Cinema Grade. $99 a year, or $249 perpetual with 30 months of updates and an optional $49 a year after that. 30-day refund, two devices, Mac and Windows, all hosts. The demo is complete but watermarked. [verified: [site](https://www.cinedream.io/), [docs](https://docs.cinedream.io/llms-full.txt)]
- Needs macOS 13.4+, 16 GB RAM, Resolve 20+. [verified: docs]
- Resolve must come from Blackmagic's site, not the Mac App Store: the store's sandbox stops "Open Controls" working. [verified: [ProVideo Coalition, 15 Dec 2025](https://www.provideocoalition.com/grade-more-intuitively-with-cinedream/)]

### 1.2 Two different products share the name
Find out which one a node contains before touching it.

| | Full Editor | Native OFX plugins |
|---|---|---|
| In Resolve | "CineDream" effect; Open Controls launches a separate app | "Base Correction" and "Final Grading" effects |
| Handover | Apply in the app, then Apply in Resolve's Inspector. For the next clip: select it in Resolve, return, Refresh | Live, on the image, on the Edit page or a Color node |
| Limits | No Shot Matching page in Resolve, because an OFX there cannot send several clips. No real-time playback in the app | Newer (beta April 2026); the developer does not present it as a full replacement for the editor |

[verified: docs; ProVideo Coalition; [vendor video](https://youtu.be/VS9OUQHSxOk)]

**Rule:** in Resolve, CineDream does not match shots for you. The docs point to Resolve groups and split screen instead. [verified: docs]

### 1.3 Required project settings
Follow these or every CineDream value is wrong. [verified: docs]

1. Color science: **DaVinci YRGB, not colour managed**. CineDream does its own conversion, and two managers collide.
2. Timeline and output: Rec.709 Gamma 2.4 (broadcast) or 2.2 (web). Use Rec.709 (Scene) if the Resolve preference "Viewers match QuickTime player when using Rec.709 (Scene)" is on; then set CineDream's gamma to its Apple/QuickTime option (written as 1.9 on one docs page and 1.96 on others).
3. CineDream's ICC Profile checkbox must match Resolve's "Use Mac display color profiles for viewers".
4. Set the **Input Color Profile** by hand for each camera. The list includes Nikon N-Log, RED Log3G10, Canon Log/2/3, DaVinci Wide Gamut and ACEScct.
5. Output is **Rec.709 only; no HDR**. That suits this team's delivery, but the grade is not future-proof.

Consequences [judgement]:
- Feed it untouched log. No CST, camera LUT or RCM before it.
- N-RAW and R3D NE: decode to Log3G10 and choose that profile. Clips recorded as N-Log use N-Log. Never one profile across mixed cameras.
- Nodes **before** it work in camera log. Nodes **after** it work on a finished Rec.709 image, where highlights are already compressed, so sky recovery belongs *before* it.
- If the project is in DaVinci Wide Gamut with an output CST, CineDream does not simply drop in. Either rebuild that project around it, or use Film Look Creator.

The internal space is described inconsistently: the FAQ says ARRI LogC, the marketing says ACES 2.0-based ([CineD, 7 Sep 2026](https://www.cined.com/cinedream-releases-native-plug-ins-for-premiere-pro-after-effects-final-cut-pro-and-davinci-resolve-on-image-grading-with-aces-2-0-color-management/)). Do not build numeric assumptions on either. [verified that both claims exist]

### 1.4 What each control does
[verified: docs, except the notes marked "judgement"]

| Area | Control | Effect | Note for the colorist (judgement) |
|---|---|---|---|
| Develop | Emulation: **CineBoss, CineLook, CineVision, CineLab** | Film rendering; switched on when a profile is chosen. Off = plain Rec.709 conversion | The docs do not describe each stock's character. Render all four on *this* film's skin and pick by eye |
| Develop | Tone Curve | Strength of the emulation's contrast | First thing to reduce when the image is muddy |
| Develop | Film Color | Strength of the emulation's colour | First thing to reduce when skin goes orange or greens teal |
| Develop | Temperature, Tint, Exposure | Primary balance | Set per shot |
| Basic | Exposure, High/Mid/Shadow, Contrast, Pivot, Temp, Tint, Auto WB, Saturation (global and by range) | Ordinary primaries. Area Auto WB added in 1.1.9 | Do not Auto WB a wide of coloured cloth: it neutralises the clothes |
| Advanced | Wheels, RGB curves (five fixed points), HSL (six ranges: hue, saturation, luminance) | Global shaping | HSL is a whole-frame move, not a mask |
| Effects | Vignette, Gradient | Exposure, tint, saturation | **Cannot be tracked** |
| Final | Look LUT (100+ built in), separate Luma, Color and Overall mix, second LUT | Stylised look | Mix Luma and Color separately; start low |
| Final | Film Density: highlight roll-off, fade, global density, density per colour, including skin | Darkens colour as it saturates | Density darkens; on dark skin that can cost facial detail |
| Final | Bloom, Halation, Grain | Texture | Grain is shown at lower resolution in the app; judge a Resolve render |

**What it cannot do:** qualifiers, power windows, tracked or keyed masks. The FAQ tells you to use the host's masks. So sky, face and foliage work must happen in native nodes. [verified: docs]

### 1.5 The skin tool
Two viewer overlays [verified: docs, vendor video]:
- **False Color:** exposure, 0–100 IRE, with a legend.
- **False Color Skin Tones:** hue only. Magenta = too red/magenta, green = too green, **yellow = on target**. Move Tint until skin reads yellow.

The documentation is one or two sentences for each. It publishes no thresholds and says nothing about dark skin. One reviewer reads skin at about 50–70 on the exposure overlay ([Mo Hossain](https://youtu.be/SO3IEcetsrU), an entry in CineDream's own competition). [verified]

Rules [judgement]:
- Yellow means the *hue* is right. Skin can read yellow and still be too dark, too dense or too saturated.
- **Do not apply 50–70 IRE to dark skin.** That range would wash it out. Set exposure against the face's own shape: visible highlight on forehead and cheek, readable shadow side, separation from hair and background.
- Read several frames per shot, on lit skin, avoiding make-up, specular shine and coloured light spill.
- Back it up with numbers from the rendered file: median luma, hue and saturation inside a face mask, compared across the scene.
- Turn both overlays off before rendering. Check one rendered frame per timeline for false colour.

### 1.6 Placement
The docs allow CineDream on each clip, or once at **group or timeline level** with balance and matching done natively at clip level first. [verified: docs] Use the second pattern:

```
CLIP LEVEL   (camera log)        1 Balance (CDL)  2 Match trim (CDL)  3 Sky  4 Face  5 Foliage
GROUP POST-CLIP                  6 CineDream: one input profile + one look state
TIMELINE     (Rec.709)           7 Trim / legalise only
```
One colour group per camera *and* look. [judgement] This keeps per-shot work in nodes a script can reach, and changing the look means changing one group node. Shared and group-level nodes only store properly from CineDream 1.1.0. [verified: release notes]

### 1.7 Can an agent drive it?
Facts:
- No CLI, API or scripting is documented. There is no control-surface support. The FAQ says no LUT export is planned; 1.1.6 added export of its *internal look* LUTs, not of your grade. [verified: docs]
- Resolve's documented scripting API (21.1 stub) can apply a `.drx` with `ApplyGradeFromDRX(path, gradeMode)`, set a LUT, enable or disable a node, list the tools in a node, copy grades and set a CDL. It has no call to add or connect nodes, or to set an OFX parameter. [verified: API stub in the [samuelgursky repository](https://github.com/samuelgursky/davinci-resolve-mcp)]
- That project says OFX settings inside a `.drx` can be decoded and rewritten offline. Its own live tests were on Resolve 19.1.3, and CineDream appears nowhere in the repository. Its docs warn that a wrong ID crashed Resolve, including at start-up of a saved project. [verified as its claims]
- CineDream's licence forbids reverse engineering and modification. [verified: docs EULA] Decoding its private settings may fall foul of that. Do not build on it. [judgement]

**Working method [judgement, untested]:**
1. A person builds the tree once by hand and saves each state as a still, exported as `.drx`. Suggested grid: camera profile (N-Log, Log3G10, Canon) × chosen emulation × strength (light, medium, full).
2. Name each file with profile, emulation, strength, CineDream build and Resolve version.
3. The script applies the `.drx` first, because it **replaces the graph it is applied to**, and only then sets per-shot CDL values. Reversing the order on the same graph loses the correction. With the look on the group post-clip graph, the clip graphs should be untouched; confirm that in the first test.
4. Check the returned boolean, `GetNumNodes()` and the node labels, then render frames and compare them with the reference for that state. A `True` return is not proof the plugin rendered.
5. If a state is missing, ask the owner to save it. Do not click through the app.

**First test to run:** save a CineDream node as `.drx`, apply it to a second clip, render both, compare. If the difference is not essentially zero, abandon this route and use Film Look Creator for agent-run grades.

### 1.8 Other limits and version traps
[verified: docs and release notes]
- It reads the original clip, so it ignores Resolve resizing, rotation, desqueeze and vertical framing. Workaround: compound clip.
- Heavy effects need render cache or a lower timeline proxy.
- LUT folders must not move; avoid `( ) " #` and spaces in the path.
- Current Mac version is **1.1.15 (22 Dec 2026)**, which fixes a GPU memory leak in the Resolve plugins.
- Earlier fixes that affect old grades: 1.1.8 (keyframes render properly), 1.1.10 (density and vector colour values assigned correctly), 1.1.13 (hue and density starting values). **1.1.0 broke compatibility with 1.0 and may shift colours.**

Rule [judgement]: freeze the version during a job. After any update, re-render the reference frames. Recheck density and hue on anything saved with the Resolve plugins before 1.1.13.

### 1.9 How good is the evidence?
Thin. Much of the praise online comes from entrants to the vendor's grading competition or from affiliates. The most useful user view is Hossain's: roughly 80–90% of a job in one node, but not a replacement for a node-based grade, because tracked dodge/burn and windows sit outside it. [verified: video transcript] I found no critical long-term review from an independent colourist.

## 2. The "First Seed" PowerGrade
- Most likely **"The first seed PowerGrade" by The dormant seed (Jacopo Ficulle)**, [€39 on Gumroad](https://thedormantseed.gumroad.com/l/thefirstseed): a "clean film look" with a hybrid LUT developed with colourist Tobia Montanari, 5.0 from 14 ratings. [verified listing; the match to the owner's copy is by name only]
- The page does not publish the node tree. The same author's [free tutorial](https://youtu.be/vfCr-xitjPc) shows a comparable six-node build [verified: transcript], though it is **not confirmed to be First Seed's contents**:
  1. Exposure, contrast, pivot
  2. White balance
  3. Saturation, with density through ColorSlice
  4. Highlights and gamma
  5. CST from camera to Rec.709 / Cineon Film Log, with DaVinci tone mapping and saturation-compression gamut mapping
  6. Resolve's built-in Kodak 2383 D55 LUT, then a Log-wheel trim to take blue out of the shadows
- **Never stack it with a CineDream emulation.** Both appear to do their own film transform, and two produce crushed, over-dense, orange skin. Choose one per project. [judgement]
- It is an ordinary node tree, so its nodes are more reachable by script than CineDream's. If the owner likes both looks equally, prefer First Seed for agent-run jobs. [judgement]

## 3. Alternatives and prices

"Drivable" means without clicking: by script, LUT, DCTL or `.drx`. DCTL and OFX settings travel in a `.drx`, but the API cannot change them one by one. Drivability ratings are [judgement].

### 3.1 Look and film emulation

| Tool | Price | Would it help this team? | Drivable |
|---|---|---|---|
| **Film Look Creator** | Included in [Studio ($295 once)](https://www.blackmagicdesign.com/products/davinciresolve) [verified] | Yes: free, first-party, works inside a Wide Gamut pipeline | Good, by `.drx` |
| **Dehancer Pro** | $29/month billed $348/year; [lifetime $1,099 individual, $1,999 studio](https://www.dehancer.com/pricing/lifetime/davinci_resolve) [verified] | Deep film model and a LUT generator, but duplicates CineDream | `.drx`; LUT for colour only |
| **FilmConvert Nitrate** | [$119 Resolve, $179 all hosts](https://www.filmconvert.com/purchase), once (list $149/$225); halation add-on $49 [verified] | Duplicates CineDream | `.drx` |
| **Filmbox Looks / Pro** | [Looks](https://videovillage.com/filmbox-looks/) $29/quarter or $199 once; [Pro](https://videovillage.com/filmbox/) $129/quarter or $999 once; 14-day trial of Looks [verified] | The most credible upgrade if the owner wants a different film response | `.drx` |
| **EMUL8 V4** | [€149 once](https://www.newsshooter.com/2026/12/19/emul8-v4-film-emulation-plugin-for-davinci-resolve-final-cut-pro/), no trial [verified, secondary] | Has an N-Log profile; still duplicates | `.drx` |
| **Cullen Kelly** | [Contour](https://cullenkellycolor.com/contour) $175/quarter, $599/year, $850 once; [Genesis](https://cullenkellycolor.com/genesis) $999, or $1,999 with masterclass; [Voyager LUTs](https://cullenkellycolor.com/toolkit/all) $79/$129; some tools free [verified] | Contour is for *designing* a look. Voyager is the cheap, simple option | Voyager: excellent, through `SetLUT`. Others: `.drx` |
| **Mononodes Look Lab Print** | [€399 or €799 by edition](https://mononodes.com/look-lab-print-ofx/) [verified] | Look-building for a skilled hand | DCTL/OFX, `.drx` |
| **PixelTools** | [Single DCTLs](https://pixeltoolspost.com/collections/all) mostly $65–$200; Fixed Node Tree Collection $59.99; Film Emulation Bundle $474.99; everything $1,504.99; free demos [verified] | The node tree is worth studying, not needed | DCTL, `.drx` |
| **DeMystify** | [Shop](https://www.demystify-color.com/shop): Film Print Emulation LUTs **free**; most tools €20–€40; Film Aesthetics 2.0 €169 [verified] | Best free alternative look | LUTs: excellent |
| **fylm.ai** | Vendor page blocked; a third party gives Lite at about $7/month, billed yearly [reported] | Web-based look design, outside the pipeline | LUT export |

**Film Look Creator, from a working colourist.** Waqas Qazi, who sells a rival product, rates it fine for web and casual work but not for their own professional jobs ([video, 7 Apr 2026](https://youtu.be/1AHNkgabU_k)). [verified: transcript] Useful points:
- Balance first. Place it just before the output transform, in DaVinci Wide Gamut, and leave its colour-space overrides alone.
- Core looks: *Rochester* is Kodak-like (warm highlights, deeper skin); *Akasaka* is Fuji-like (cyan sky, yellower skin).
- Best controls: subtractive saturation, richness and bleach bypass together; grain with image defocus.
- Weak controls: skin bias breaks quickly and split tone falls apart. Use native nodes for those.
- "3D LUT compatible" mode removes the spatial effects.

For dark skin, go carefully with *Rochester* and richness: both deepen skin. Try them at low blend and compare face luma before and after. [judgement]

**Choosing between CineDream and Film Look Creator [judgement]:**

| Situation | Use |
|---|---|
| Owner is grading by hand and likes the CineDream look | CineDream |
| Agent-run grade, mixed cameras, Wide Gamut pipeline | Film Look Creator |
| Any chance of an HDR deliverable | Film Look Creator |
| Emulation must be tuned finely per shot by script | Neither: native nodes plus a LUT |

### 3.2 Matching and skin

| Tool | Price | What it does | Verdict |
|---|---|---|---|
| **Colourlab AI Suite** | [$49/month, $390/year, $790 once](https://colourlab.ai/pricing/); sale to 3 Jan 2027: $25, $300, $600. Desktop alone $29/$290/$590. 14-day trial, no card [verified] | Auto-balance, reference matching, six Resolve plug-ins | **Trial later** |
| **Mononodes Face-Off** | [199](https://mononodes.com/face-off/) (currency presumably €) [verified] | Up to seven faces side by side, with a skin-only vectorscope | Good human check; a script can do it free |
| **Mononodes MONO-Match** | [199](https://mononodes.com/mono-match/), **needs their Lab DCTL** [verified] | Matches exposure, tint and saturation from a face by moving the mouse over calibrated screen positions | No: fragile, and needs screen-control permission |

Colourlab is the one vendor here that openly supports agents. Its [Claude & MCP page](https://colourlab.ai/technology/claude-mcp/) describes: fetch the Resolve timeline, balance the clips, push back. Three cautions [verified on vendor pages]:
- **Pushing overwrites the grade on the affected clips.** Use a duplicate timeline, before any other colour work.
- **The desktop app does not support RAW yet.** N-RAW and R3D NE would need transcodes, or Balance OFX inside Resolve (Suite only).
- Coverage of all functions through MCP is stated as a direction, not a finished feature.

Independent evidence is dated and mixed: a No Film School piece found it quick and workable, but said technically good matches can still need a lot of a colourist's work. [reported] I found no test on dark skin. Make that the trial's pass/fail test.

### 3.3 Noise, tracking and finishing

- **Neat Video 6 Pro:** about $180 for Resolve, Home $100 [reported; vendor site blocked]. In [one colourist-run test](https://thepostvillage.squarespace.com/blog/a-decade-old-plugin-beats-resolves-ai-noise-reduction) (Resolve 19, January 2025), Neat looked best at about 14 fps, Resolve's UltraNR ran near 1 fps with uneven results, and traditional noise reduction ran at 3–4 fps with acceptable results. [verified; subjective, old version] Each camera/ISO profile needs a click-through, then can be stored as a `.drx`. [judgement]
- **Mocha Pro:** $325/year or $765 perpetual for one host's plug-in. **Sapphire:** $545/year or $1,865 perpetual for Adobe/OFX. [reported: CG Channel launch coverage of [Mocha](https://www.cgchannel.com/?p=172661) and [Sapphire](https://www.cgchannel.com/?p=172224); Boris store prices did not load] Neither solves a problem this team has. Magic Mask, power windows and Resolve's trackers cover sky and face work.

### 3.4 Panels and monitoring

- **Panels** (Blackmagic US): Speed Editor $435, Micro Color Panel $559, Mini Panel $2,319, Advanced Panel $34,665. [verified: [panels](https://www.blackmagicdesign.com/products/davinciresolve/panels), [keyboards](https://www.blackmagicdesign.com/products/davinciresolve/keyboard)] They speed up human hands and give agents nothing.
- **Probe:** Calibrite Display Plus HL, [$259 on sale, $339 regular](https://calibrite.com/us/product/display-plus-hl/). [verified]
- **I/O box:** UltraStudio Monitor 3G $179 (HD); Mini Monitor 12G $445. [verified: [Blackmagic](https://www.blackmagicdesign.com/products/ultrastudio)]
- **Free first step:** on a Mac with an XDR display, use Apple's reference mode [HDTV Video (BT.709-BT.1886)](https://support.apple.com/en-us/108321), in a dim room. [verified] Uli Plank, in [Digital Production (8 Apr 2026)](https://digitalproduction.com/2026/04/08/luts-tags-or-icc-getting-colours-right-in-resolve-on-a-mac/), finds these screens come close to a properly calibrated lower-priced monitor, with better blacks. Plank measured white a little low (around 90 nits, not 100) and still advises an I/O box and calibrated monitor for television. [verified]
- Plank also reports that YouTube rewrote clips' colour tags to standard Rec.709 on upload. So do not rely on unusual gamma tags surviving. Export as Rec.709 (Scene), then check the *uploaded* file on a phone. [verified; the phone check is Plank's too]

A display nobody has checked explains "too dark" notes better than any missing plugin. An agent measuring pixels does not see the owner's screen. If numbers say the face is fine and the owner says it is muddy, check the display mode before regrading. [judgement]

## 4. Automation tools

### 4.1 Blackmagic's own MCP server: the default
- Resolve **21.1 Studio** (8 Sep 2026) added a native server: File > Setup AI Assistants, with Claude Code supported. The same release added about 20 API functions, including fades, transitions, speed changes, transcription with speakers, and multicam. External Python scripting became Studio-only. [verified: [Blackmagic](https://www.blackmagicdesign.com/media/partial/release/20260908-03), [Digital Production](https://digitalproduction.com/2026/09/08/resolve-21-1-adds-mcp-and-finally-gets-presets/)]
- **21.2** improved the assistants' colour and Fusion abilities and lets them export frames or thumbnail grids. [verified: [Newsshooter](https://www.newsshooter.com/2026/11/04/blackmagic-design-davinci-resolve-21-2/)] **21.2.1** added skills support. [verified: [Newsshooter](https://www.newsshooter.com/2026/12/02/blackmagic-design-davinci-resolve-21-2-1/)]
- Digital Production notes Blackmagic did not explain permissions, safeguards or logging. [verified] So: duplicate the project first, and never point it at the only copy.
- Community measurements on 21.2 report new `GetCDL` and auto-colour calls, and one user reports a `SetCDL` grade missing from exported single frames on 21.2.1. [reported: samuelgursky changelog and issue #437] **Check a real render, not only an exported still.**
- Do not upgrade mid-job. A 21.2 project reportedly cannot be opened in 20.3.2. [reported]

### 4.2 Community servers
Figures from GitHub, 23 Dec 2026. [verified]

| Project | Licence | Stars | Last push | View (judgement) |
|---|---|---|---|---|
| [samuelgursky/davinci-resolve-mcp](https://github.com/samuelgursky/davinci-resolve-mcp) | MIT | 4,940 | 22 Dec 2026 | The serious one: near-complete API coverage plus an offline `.drx`/`.drp` editor |
| barckley75/resolve-claude-mcp | MIT | 413 | 14 May 2026 | Superseded by the native server |
| hiteshK03/davinci-resolve-mcp | MIT | 191 | 28 Mar 2026 | Stale; adds Whisper |
| apvlv/davinci-resolve-mcp | MIT | 81 | 22 Oct 2026 | No clear advantage |
| hoyt-harness/davinci-mcp-professional | GPL-3.0 | 27 | 14 Nov 2026 | Aims to use fewer tokens; small user base |

Security posture of samuelgursky's server, from reading the source without running it [verified]:
- Runs locally over stdio by default. Network listeners are optional, loopback-only and token-protected. It has a security policy, and it contacts GitHub to check for updates.
- It is large (about 60,000 lines of Python) and changes quickly. An earlier version's `.drx` merge destroyed windows, qualifiers and OFX data.

**Rule [judgement]:** use the native server plus the team's own Python. Treat samuelgursky's as reference reading. If it is ever installed, that is the owner's decision: pin a version, use duplicate projects, and keep the offline `.drx` writer switched off. Running two servers against one Resolve invites conflicts.

### 4.3 AutoSubs
[AutoSubs](https://github.com/tmoroney/auto-subs): free, MIT, transcribes locally with speaker labels, runs from Resolve's script menu, not compatible with the App Store build. [verified: README] Worth it only if Resolve's own transcription struggles with accents or local languages. Test both on one real speech, and have a speaker of the language check it. [judgement]

## 5. Verdict

### Buy now
**Nothing.** Do these free things first [judgement]:
1. Set and record the display mode (section 3.4).
2. Update CineDream between jobs, then freeze it.
3. Run the `.drx` round-trip test (section 1.7).
4. Build one PowerGrade: native balance and match nodes, sky, face and foliage nodes, and **one** look node.
5. Script a contact sheet of face crops from every shot, with median luma, hue and saturation.

### Maybe later, in this order

| # | Item | Buy only if | Free route |
|---|---|---|---|
| 1 | Probe, $259 (plus I/O box, $179) | No XDR reference mode, or the owner's notes keep disagreeing with measurements | Apple reference mode; compare on a phone and a TV |
| 2 | Neat Video, about $180 | Demo beats Studio noise reduction on the team's worst reception clip, *in motion* | Temporal NR, then light spatial NR; expose a little darker |
| 3 | Colourlab Suite, $49/month | The trial matches a mixed-camera scene with dark skin faster than CDL plus contact sheet. Pay monthly first; do not let the sale date decide | Resolve Shot Match, group grades, CDL matching |
| 4 | Face-Off, 199 | The owner personally does the final skin check | The scripted contact sheet |
| 5 | Filmbox Looks, $199, or Voyager, $79–$129 | The owner dislikes all of CineDream, First Seed and Film Look Creator | DeMystify's free print LUTs; Resolve's 2383 LUT |

### Do not buy

| Item | Reason | Free route |
|---|---|---|
| Dehancer, FilmConvert, EMUL8, fylm.ai | Same job as CineDream | Film Look Creator |
| Filmbox Pro, Genesis, Contour | Good tools, but the look is not the bottleneck | Native look nodes plus a print LUT |
| Mononodes MONO-Match | Drives the mouse; needs another paid DCTL | CDL matching from measured faces |
| PixelTools full bundle | Overlaps Resolve's own tools | ColorSlice, Color Warper, HDR wheels |
| Mocha Pro, Sapphire | No matching need | Magic Mask, windows, trackers |
| Panels, for the agents' sake | Agents have no hands | Script and `.drx` |

**What would change this verdict:** CineDream failing the round-trip test (then Film Look Creator becomes the default look node, still free), or the owner rejecting all three existing looks on correctly balanced footage.

## 6. Failure signs that point to tool misuse [judgement]

| Symptom | Likely cause | Check |
|---|---|---|
| Whole image dense, skin orange | Two film transforms stacked | Disable look nodes one at a time |
| Flat or wildly contrasty after CineDream | Wrong input profile, or RCM still on | Project colour science, then the profile |
| Every shot from one camera shares a cast | One profile used for mixed cameras | Colour group membership |
| Skin overlay yellow, face still muddy | Hue right, exposure or density wrong | Face luma; reduce Tone Curve or density |
| Greens turn teal | Look colour strength too high | Lower Film Color, then a native foliage node |
| Corrections vanished | `.drx` applied after the CDL | Apply `.drx` first |
| Reframed clip renders at its original framing | CineDream ignores Resolve sizing | Compound clip |
| Looks right in stills, wrong in the film | Judged on frames | Render the scene and watch it play |

## Sources
All opened unless marked.
- CineDream: [site](https://www.cinedream.io/); [full documentation, FAQ, licence and release notes](https://docs.cinedream.io/llms-full.txt); [vendor Resolve plug-in video](https://youtu.be/VS9OUQHSxOk) (transcript)
- [ProVideo Coalition on CineDream](https://www.provideocoalition.com/grade-more-intuitively-with-cinedream/); [CineD on the native plug-ins](https://www.cined.com/cinedream-releases-native-plug-ins-for-premiere-pro-after-effects-final-cut-pro-and-davinci-resolve-on-image-grading-with-aces-2-0-color-management/); [Mo Hossain](https://youtu.be/SO3IEcetsrU) (transcript)
- [The first seed PowerGrade](https://thedormantseed.gumroad.com/l/thefirstseed); [author's free tutorial](https://youtu.be/vfCr-xitjPc) (transcript)
- [Waqas Qazi on Film Look Creator](https://youtu.be/1AHNkgabU_k) (transcript)
- Blackmagic: [21.1 release](https://www.blackmagicdesign.com/media/partial/release/20260908-03); [Resolve](https://www.blackmagicdesign.com/products/davinciresolve); [panels](https://www.blackmagicdesign.com/products/davinciresolve/panels); [keyboards](https://www.blackmagicdesign.com/products/davinciresolve/keyboard); [UltraStudio](https://www.blackmagicdesign.com/products/ultrastudio)
- [Digital Production on 21.1](https://digitalproduction.com/2026/09/08/resolve-21-1-adds-mcp-and-finally-gets-presets/); [Digital Production on Mac colour](https://digitalproduction.com/2026/04/08/luts-tags-or-icc-getting-colours-right-in-resolve-on-a-mac/); Newsshooter on [21.2](https://www.newsshooter.com/2026/11/04/blackmagic-design-davinci-resolve-21-2/), [21.2.1](https://www.newsshooter.com/2026/12/02/blackmagic-design-davinci-resolve-21-2-1/) and [EMUL8](https://www.newsshooter.com/2026/12/19/emul8-v4-film-emulation-plugin-for-davinci-resolve-final-cut-pro/)
- Vendor prices: [Dehancer individual](https://www.dehancer.com/pricing/individual) and [lifetime](https://www.dehancer.com/pricing/lifetime/davinci_resolve); [FilmConvert](https://www.filmconvert.com/purchase); [Filmbox](https://videovillage.com/filmbox/) and [Filmbox Looks](https://videovillage.com/filmbox-looks/); [Cullen Kelly](https://cullenkellycolor.com/toolkit/all); [PixelTools](https://pixeltoolspost.com/collections/all); [Mononodes](https://mononodes.com/dctls/); [DeMystify](https://www.demystify-color.com/shop); [Calibrite](https://calibrite.com/us/product/display-plus-hl/)
- Colourlab: [pricing](https://colourlab.ai/pricing/); [Claude & MCP](https://colourlab.ai/technology/claude-mcp/); [version 4](https://colourlab.ai/products/colourlab-ai-4/); [Balance OFX](https://colourlab.ai/products/balance-ofx/)
- [Noise-reduction comparison](https://thepostvillage.squarespace.com/blog/a-decade-old-plugin-beats-resolves-ai-noise-reduction); CG Channel on [Mocha](https://www.cgchannel.com/?p=172661) and [Sapphire](https://www.cgchannel.com/?p=172224)
- [samuelgursky/davinci-resolve-mcp](https://github.com/samuelgursky/davinci-resolve-mcp) (source, changelog, security policy); [AutoSubs](https://github.com/tmoroney/auto-subs)
- [Apple reference modes](https://support.apple.com/en-us/108321)
- Snippet only: [No Film School on Colourlab](https://nofilmschool.com/ai-comes-filmmaking-colourlab)

## Could not verify
- **Whether CineDream survives a `.drx` round trip**, at clip or group level. The whole automation route rests on this.
- Which CineDream form and build the owner has, and whether their Resolve is the App Store version or 21.1+.
- That the owner's "First Seed" is the product identified here, and what its nodes contain.
- CineDream's skin-tool thresholds, and how it behaves on dark skin. Not documented.
- The character of each CineDream emulation. Not documented in any detail.
- The owner's display model, and whether it has a reference mode.
- How well Colourlab's MCP connection works in practice, and any matching test on dark skin.
- The tool list and safeguards of Blackmagic's native MCP server.
- Vendor-page prices for Neat Video, Boris products, fylm.ai and Compass. Currency of the Mononodes "199" prices.
- DeMystify's Filmbox versus Genesis comparison: it exists, but its text and transcript would not load.
- Colorist Factory: not researched beyond DeMystify's own shop. Demos were not run for any product.
