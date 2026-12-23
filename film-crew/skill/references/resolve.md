# DaVinci Resolve for an automated operator

> **Tools:** `tools/resolve_crew.py` already wraps the safe parts of this API. **Node tree:** the one to build is `node-tree.md`; its labels win over the table in §3.

Researched December 2026. Nothing here was run against a live Resolve. Tags: **[verified]** = I opened the source and it says this. **[reported]** = secondary source, snippet, or one person's test. **[judgement]** = my inference.
Source codes (RM, CG, EG, API, STUB, LEDGER, NOTES) are expanded under Sources. RM pages are the printed page numbers of the 21.1 manual.

## 0. Rules to follow before anything else

1. **Read the installed API first.** Older advice ("the API has no transitions, speed or audio level") is wrong from Studio 21.1 on. Run `resolve.GetVersionString()`, then read `DaVinciResolveScript.pyi` and `CHANGELOG.md` in `/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Scripting/` [reported: ISM].
2. **`True` is not evidence.** Re-read the state, or render a short range and watch it.
3. **The API cannot build or read a grade.** It cannot add nodes or set wheels, curves, qualifiers or windows. A person builds one labelled node tree by hand; scripts then apply and drive it (§3).
4. **Work on copies.** `Timeline.DuplicateTimeline(name)` before editing, `TimelineItem.AddVersion(name, 0)` before grading, `ProjectManager.ExportProject()` before a session.
5. **Judge moving pictures.** Stills cannot show matte chatter, exposure drift, grain, cut rhythm or tracking slip.

## 1. Versions

| Release | What matters |
|---|---|
| **21.2.1** (2 Dec 2026), newest found | MCP assistant supports "skills and deeper integrations"; fixes power windows remaining after pasting grades, render-in-place of Magic Mask on keyframed nodes, hang trimming clips with Voice Isolation, Film Look Creator flicker in Fusion; more scripting changes [reported: Newsshooter] |
| **21.2** (4 Nov 2026) | AI assistants improved for Color and Fusion, can export frames and make thumbnail grids; conform-lock several timeline clips to one source; restore last edit points; slow MP3 audio-only renders fixed [verified: NOTES 21.2] |
| **21.1.2** | Fixes render failures for in/out ranges containing Magic Mask clips; smaller Magic Mask cache [verified: NOTES] |
| **21.1.1** | `ApplyGradeFromDRX` can target all node layers [verified: NOTES]. Async versions of transcription, scene cut, Smart Reframe, subtitles and Quick Export [reported: Digital Production] |
| **21.1** (8 Sep 2026) | Native MCP server; transitions, speed, fades, audio normalise, auto-align, multicam and transcripts in the API; missing-LUT/DCTL overlay; **advanced scripting requires Studio**; Python 2 dropped [verified: NOTES] |

- 21.x on Mac needs macOS 15+ and Apple Silicon; 16 GB for advanced AI tools, 32 GB for background rendering [verified: NOTES 21.2].
- Projects opened in 21.2 no longer open in 20.3.2, although the library stays readable. Back up the library and each project before upgrading [verified: NOTES 21.2]. **Never upgrade in the middle of a job** [judgement].

### The native MCP server
- `File > Setup AI Assistants` supports Claude Desktop and Claude Code. Scripts the assistant creates have its disk and network permissions [verified: RM ch.201 p.4318].
- One person's inspection of the install [reported: ISM]: a stdio binary at `/Applications/DaVinci Resolve/DaVinci Resolve.app/Contents/Applications/ResolveMCP`. Tools include `get_scripting_api` (serves the installed stub), `search_scripting_api`, `run_script` (sandboxed; 10 s default, 60 s maximum), `run_script_unsafe`, `generate_lut` (Python function → .cube) and `update_dctl`.
- It must run on Resolve's own Mac. A sandboxed script can still delete clips.
- **Choice [judgement]:** use the native server for API look-up, LUTs and short edits. Use a normal external Python script for long jobs (renders, transcription, tracking) because of the 60 s limit.

## 2. What the scripting API can do

Signatures come from the README mirror (v21.0.4, 24 Jul 2026) [verified: API]. Items marked † come from a published extract of the 21.1 stub [verified against that extract: STUB]. The installed stub wins over both. Frame and track indexes differ by call; node, track and timeline indexes start at 1.

### Project manager and project
- `CreateProject(name)`, `LoadProject(name)`, `SaveProject()`, `CloseProject(project)` (**closes without saving**), `ExportProject(name, path, withStillsAndLUTs=True)`, `ImportProject(path)`, `ArchiveProject(...)`.
- `GetTimelineByIndex(i)`, `SetCurrentTimeline(tl)`, `GetSetting(name)`, `SetSetting(name, value)`, `GetGallery()`, `RefreshLUTList()`, `ExportCurrentFrameAsStill(path)`.
- `GetColorGroupsList()`, `AddColorGroup(name)`, `DeleteColorGroup(group)`.
- Render: `GetRenderFormats()`, `GetRenderCodecs(format)`, `SetCurrentRenderFormatAndCodec(format, codec)`, `SetRenderSettings({...})`, `AddRenderJob()` → id, `StartRendering([ids])`, `GetRenderJobStatus(id)`, `RenderWithQuickExport(preset, {...})`.

### Media pool
- `ImportMedia([...])`, `CreateEmptyTimeline(name)`, `CreateTimelineFromClips(name, ...)`, `AutoSyncAudio(items, settings)`.
- `AppendToTimeline([{clipInfo}, ...])`: `mediaPoolItem`, `startFrame`, `endFrame`, `mediaType` (1 video only, 2 audio only), `trackIndex`, `recordFrame`. **This is the main editing call.**
- `ImportTimelineFromFile(path, options)`: AAF, EDL, XML, FCPXML, DRT, ADL, OTIO.
- `CreateMulticamClip(clips, options)`†. `MediaStorage.AddClipMattesToMediaPool(item, [paths], stereoEye)`; `GetClipMatteList(item)`.
- `MediaPoolItem`: `GetClipProperty`/`SetClipProperty`, metadata, markers, `LinkProxyMedia`, `ReplaceClip`, `TranscribeAudio()`, `GetTranscription()`† → segments with start, end, text, speaker and words. **Use this for story-led cutting of vows, speeches and podcasts.**

### Timeline
- `GetItemListInTrack(type, i)`, `AddTrack(type, sub)`, `DeleteClips(items, ripple)`, `DuplicateTimeline(name)`, `CreateCompoundClip`, `CreateFusionClip`, `Export(path, type, subtype)`, `SetMarkInOut`, `SetCurrentTimecode(tc)`, `AddMarker(...)`.
- `DetectSceneCuts()`; `CreateSubtitlesFromAudio({...})` with constants for language, caption preset, characters per line (1–60, default 42), single/double line and gap (0–10).
- `GrabStill()`, `GrabAllStills(source)`, `GetNodeGraph()`, `SetVoiceIsolationState(track, {...})`.
- `NormalizeAudioLevel(items, {normalizationMode, targetLevel, targetLoudness, setLevelMode})`†, `AutoAlignClips(items, {...})`†.

### Timeline item
- `SetProperty(key, value)`/`GetProperty(key)`: Pan, Tilt, ZoomX, ZoomY, RotationAngle, AnchorPoint, Pitch, Yaw, Flip, Crop, CompositeMode, Opacity, Distortion, RetimeProcess, MotionEstimation, Scaling, ResizeFilter.
- `SetProperties({...})`† adds audio: `AudioVolume` (−100 to +30 dB), `AudioPan`, pitch, voice isolation, dialogue leveler.
- `SetSpeed({Percentage, PitchCorrection, StretchKeyframesToFit, RippleTimeline})`†. **Constant speed only; 0.0 is a freeze.** `SetFades({FadeIn, FadeOut})`† in frames.
- `AddTransition({type, category, position, alignment, duration})`†: category `simple|fusion|ofx|audio`, position `start|end`, alignment `left|center|right`. Returns a TimelineItem or `None`.
- `Stabilize()` and `SmartReframe()` take no arguments, so strength and subject cannot be chosen by script.
- `CreateMagicMask('F'|'B'|'BI')`, `RegenerateMagicMask()` (see §5 for the catch).
- `SetCDL({"NodeIndex":"1","Slope":"r g b","Offset":"r g b","Power":"r g b","Saturation":"s"})`.
- `CopyGrades([targets])` (current node-stack layer only), `ExportLUT(type, path)`.
- Versions: `AddVersion(name, type)` (0 local, 1 remote), `LoadVersionByName`, `GetVersionNameList`, `DeleteVersionByName`.
- Groups: `AssignToColorGroup(group)`, `GetColorGroup()`, `RemoveFromColorGroup()`.
- Fusion: `AddFusionComp()`, `ImportFusionComp(path)`, `ExportFusionComp(path, i)`, `GetFusionCompByIndex(i)`.
- Cache: `SetColorOutputCache`, `SetFusionOutputCache`. Raw: `UpdateSidecar()` (BRAW sidecar, R3D RMD).

### Node graph, colour groups, gallery
- Get a graph from `item.GetNodeGraph(layer)`, `timeline.GetNodeGraph()`, `group.GetPreClipNodeGraph()` or `group.GetPostClipNodeGraph()`.
- `GetNumNodes()`, `GetNodeLabel(i)`, `GetToolsInNode(i)`, `SetLUT(i, path)`, `GetLUT(i)`, `SetNodeEnabled(i, bool)`, `SetNodeCacheMode(i, mode)`, `ApplyGradeFromDRX(path, gradeMode)` (0 no keyframes, 1 source timecode aligned, 2 start frames aligned), `ApplyArriCdlLut()`, `ResetAllGrades()`.
- Gallery albums: `ImportStills([paths])`, `ExportStills([stills], folder, prefix, format)` where format can be `drx`, plus `GetStills`, `SetLabel`, `DeleteStills`; PowerGrade albums can be created and listed.

### Fusion scripting
`comp.AddTool(id, x, y)`, `tool.SetInput(name, value, time)` and `tool.ConnectInput(...)` allow real shape masks (Ellipse, Polygon, B-spline), keyframes, trackers, Merge and Delta Keyer. This is the **only** scriptable route to animated masks. Rules measured by one project [reported: LEDGER]:
- The chain must run from MediaIn to MediaOut, or the render fails.
- Do not wrap a lone `SetInput` in `comp.Lock()`/`Unlock()`; the value was not applied at render.
- Fusion runs **before** the Color page, so a Fusion sky fix sees the source picture, not the graded one. Match its colour space deliberately.

## 3. What it cannot do, and the way round

[Limits: LEDGER, **reported**, mostly live-tested on 19.1.3–21.1; their absence from the README is **verified**: API]

| Not possible by script | Way round |
|---|---|
| Add, delete, connect or label colour nodes | Hand-build a PowerGrade once, export `.drx`, apply with `ApplyGradeFromDRX` |
| Lift/gamma/gain, contrast, curves, HDR wheels, ColorSlice | `SetCDL` on a reserved node; generated `.cube` via `SetLUT`; DRX variants |
| Read back a CDL or a node's enabled state | Keep a sidecar JSON of every value written; confirm with a rendered frame |
| Qualifiers, windows, trackers | Person on the Color page; or Fusion masks; or external matte clip |
| Start a Magic Mask from nothing | Person clicks the subject, then script tracks it |
| Set camera raw controls directly | Person sets them; include them in a still (see §4 warning) |
| Blade, trim, slip, slide or move an existing item | Rebuild the timeline from an edit list with `AppendToTimeline`; or generate OTIO/FCPXML |
| Speed ramps | FCPXML, Fusion, or by hand |
| Edit or style one subtitle | Write an SRT and import it |
| Fairlight buses, EQ, automation | `ApplyFairlightPresetToCurrentTimeline(name)`, clip properties, or mix outside with ffmpeg |
| Render in Place | Render a file, then re-import |

**Best editing pattern [judgement]:** keep the cut as data (source, in, out, record frame, track, reason for the shot). Each pass builds a *new* timeline from that list. Never patch dozens of items in place.

**Interchange [LEDGER, reported]:** FCP7 XML dissolves imported but rendered inert; FCPXML 1.10 exports as a folder; DRT dropped clip markers; OTIO dropped timeline markers; EDL carries video only. After any import, compare item counts and first/last frames per track.

### The node tree to build once by hand
This is the main recommendation of this file. Use node-based colour management (§4) with fixed labels so scripts can find nodes by `GetNodeLabel`, never by a remembered number [judgement, built on CG lesson 7 pp.276–281 and on MOSTYN].

The tree itself is in `node-tree.md`.

- **Why Linear for exposure:** gain in linear behaves like opening the iris. Offset in log also moves the blacks, giving fog when opening up and crunch when stopping down. Colour balance and exposure windows also work best in linear; contrast, LUTs and most plug-ins belong in log [verified: KELLY-LINEAR]. In a Linear node, slope 2.0 on all channels should equal +1 stop [judgement; test it on a grey chart]. This attacks the "dark and muddy" failure directly.
- **Parallel secondaries:** each fine-adjustment branch should take its feed from the good base, so one correction does not disturb another. If the picture is not good at the end of the base, do not move on [verified: MOSTYN].
- Separate operations need separate nodes; order inside a node is fixed [verified: CG lesson 7].
- Applying a DRX **replaces** the clip's tree, so apply it first and drive it second [judgement].
- Keep the timeline node level for grain, vignette and the final transform, not correction [verified: CG lesson 7]. Kelly places look plus output transform there, for the same reason: one decision for every shot [verified: KELLY-CM].

## 4. Colour management

### Which system
| Option | Take it when | Cost |
|---|---|---|
| **DaVinci YRGB + CST nodes in groups (default here)** | Mixed Nikon/Canon, raw highlight work, scripted tree | You must identify each clip's format |
| **RCM (YRGB Color Managed)** | Fast jobs; consistent multi-format delivery | Camera Raw palette is disabled |
| **ACES** | A client or VFX house asks | More setup; no gain for this team |

- Under RCM, raw formats are identified automatically, and the project raw settings and Camera Raw palette are **disabled**, with raw data retained [verified: RM ch.9]. The Colorist Guide is narrower: only Color Space and Gamma are disabled in a managed project [verified: CG lesson 9 p.392]. **The two official books disagree. Look at the palette on the actual clip.** If recovering sky from raw matters, node-based is the safe choice.
- Non-raw N-Log and Canon Log files are not always recognised; tag their Input Color Space by hand in RCM, or give them their own pre-clip group [verified for the need to tag: RM ch.9].
- Even with node-based management, set Project Settings > Color Management to: science DaVinci YRGB; timeline DaVinci WG/Intermediate; output Rec.709 Gamma 2.4. HDR palette and export tags read these [verified: KELLY-CM notes; same settings in MOSTYN].
- Never change the timeline colour space after grading begins. The output space can change [verified: RM ch.9].
- The "SDR Rec.709" RCM preset clips to Rec.709 gamut early; use the DaVinci Wide Gamut preset instead [verified: RM ch.9].

### Tone and gamut mapping
- No clipping happens from input to timeline. It happens from timeline to output unless a tone-mapping transform is used [verified: RM ch.9]. **LUTs and Soft Clip clip, so do highlight work before them.**
- DaVinci tone mapping gives a smooth roll-off with controlled desaturation of extremes, and suits mixed cameras. Saturation Preserving holds colour but risks unnatural highlights [verified: RM ch.9].
- **Experts disagree on the output transform.** Mostyn's 2023 tree trusts the CST defaults [verified: MOSTYN]. Kelly argues a plain CST leaves contrast unfinished and breaks on saturated lights, and shows a red-lit example [verified: KELLY-CM]. Mostyn's 2025 video also favours alternative DRTs such as OpenDRT and 2499 [reported: its description]. Kelly sells related products, so weigh that.
  **Rule:** begin with CST. If coloured LEDs, stage light or bright saturated cloth clump or go neon, test one alternative DRT on the worst five shots, then lock it for the whole film [judgement].
- **Do not stack transforms.** An output LUT expecting log, placed after a Rec.709 CST, is a common cause of harsh orange skin. The built-in Kodak 2383 looks expect Cineon Film Log input, not Gamma 2.4 [verified: MOSTYN].

### Nikon ZR, Z8, Z9
**R3D NE (ZR)**
- Resolve opens it as IPP2, REDWideGamutRGB / Log3G10. Leave that alone and set the pre-clip CST input to the same pair. Base ISOs are 800 and 6400 [reported: UMU].
- For RED raw generally, ISO acts as gain with compressed highlights that do not clip, whereas the **Exposure Adjust** control clips values outside 0–100. **Pull a bright sky down with ISO, not Exposure Adjust** [verified for R3D: RM ch.7 pp.182–187; application to NE is judgement].
- RED Tone Map and Highlight Roll-Off only act when RCM with RED IPP2 mapping is chosen [verified: RM ch.7–9]. In a node-based project, changing them may do nothing.
- There is no "Highlight Recovery" checkbox in the RED section. That belongs to formats such as BRAW and CinemaDNG [verified: RM ch.7]. Do not tell anyone to tick it for ZR footage.

**N-RAW (.NEV, Z8/Z9)**
- The 21.1 manual documents Nikon **NEF stills**, not N-RAW video; I found no "N-RAW" or ".NEV" text in it [verified by search: RM]. NEF has a Highlights slider and N-Log gamma; do not assume the video palette matches.
- Several users and a LUT vendor report **blue-channel clipping** in Resolve's native decode [reported: AHLEN, CINEMATOOLS]; other forum users say they never saw it [reported: search summary]. It matters here because skies are exactly where it shows.
- Set raw gamma to N-Log and make exposure changes *before* the Rec.709 transform. Highlights cannot be recovered after it [reported: CINEMATOOLS].
- **Unofficial test:** duplicate a clip and rename the copy `.R3D`; Resolve 20.2+ then decodes it through RED's pipeline. One author claims up to three stops more highlight detail and clean blue; he also warns it is unsupported and could stop working [reported: AHLEN]. **Never rename camera originals.** Test one copy of the worst sky, compare per-channel waveforms, and ask the owner before using it on a job [judgement].

**N-Log video files:** check by eye and scope that the CST input is N-Log gamma with the matching gamut (Rec.2020 is the guide-recommended pairing [reported: search summary]). Greens going teal and skin going orange is first a sign of a wrong or doubled input transform, and only second a grading fault [judgement].

### Raw habits
- Use the raw palette only for exposure/ISO and white balance. Contrast and looks there leave no trace in the node tree [verified: CG p.392].
- Applying a still to a raw clip can also overwrite its raw settings. Choose "Preserve Camera Raw settings" [verified: CG lesson 9].
- If you edit at half or quarter decode, turn on "Force debayer res to highest quality" at render [verified: RM ch.7].

## 5. Masking for real

### Pick the lightest tool that works
1. Whole-frame correction, or HSL curves.
2. **ColorSlice** for a hue-family shift (skin, foliage, blue sky). It blends vectors without a hard key, so there is no matte to flicker [mechanism verified: RM pp.3214–3215; ranking is judgement].
3. Soft window, tracked.
4. Qualifier, limited by a window.
5. Magic Mask for a person or solid object.
6. Depth Map for near/far separation.
7. External matte or Fusion roto.

Curves first, then qualifier or Magic Mask, matches the official guide [verified: CG p.134].

### Magic Mask v2
- Works from clicks: blue adds, red subtracts, placed in the middle of the subject. Track forward *and* backward. Faster is for rough mattes; Better adds detail and Smart Refine [verified: RM ch.139 pp.3280–3292].
- Paint corrections cover only the frames painted; they do not track. For recurring error, add clicks instead [verified: RM ch.139].
- **Consistency** (default 0) reduces edge jitter over time. Too much makes the mask lag behind movement [verified: RM ch.139]. Raise it in small steps and check the fastest movement.
- Poor with soft translucent edges such as veils, lace, smoke and flyaway hair; use a luma or 3D keyer there [verified for translucent edges: RM; wedding examples are judgement]. Good for skin against wood or earth of similar hue, where a qualifier fails.
- On one node, a qualifier or window **intersects** with the mask. Use that to remove spill [verified: RM ch.139].
- By script, `CreateMagicMask` returned `False` unless a person had already clicked [reported: LEDGER]. **Plan a click list for the owner: clip, timecode, subject.** Alternatively produce a matte outside Resolve, render it as a B/W clip, and attach it with `AddClipMattesToMediaPool`; the node connection must already exist in the DRX or be made by hand [judgement].
- Render finished masks in place as an external matte node to avoid re-tracking and cache load [verified as a feature: RM ch.139].

### Sky recovery (detail exists)
1. **Prove detail exists.** View source log/raw with the output transform off, and check each channel. A flat top line in all three channels is lost: go to replacement or leave it soft. One clipped channel can sometimes be rebuilt from the others.
2. Lower ISO or exposure in raw, *before* any LUT or transform.
3. Key the sky. For white overcast sky, turn **Hue off**, since it differs mostly in luminance. Cap saturation; set the low luminance limit at the horizon. View it as high-contrast black and white.
4. The guide's finesse for its own example: Pre-filter 1, Clean Black 5, Clean White 5, Post-filter 1. When the trees picked up the grade, Clean Black 20 and Blur 5. Treat these as a starting point only.
5. Add a soft linear window. Split hard keys over several nodes with a Key Mixer.
6. **Lower gain first**, about 0.95 in the example, so white becomes grey and can hold colour. Then push gently toward blue.
7. Blend a little sky hue into the far horizon through an outside node. Without this the sky looks pasted on.

Steps 3–7 [verified: CG lesson 3 pp.92–107]; steps 1–2 [judgement].
**Keep the sky honest:** hazy, bright West African sky is often pale. Aim for gentle tone and cloud shape, not saturated blue [judgement].

- **Detail Recovery** (Resolve FX, Studio) pulls image detail from a second input. The manual's own case is restoring detail to highlights blown out by a stylised grade [verified: RM p.3687]. It can return detail the grade removed, not detail the sensor missed.

### Sky replacement
- The FX does **not** find the sky; you must feed it a key [verified: RM ch.165 pp.3670–3674].
- Motion: "Track Original Sky" is most reliable when the sky has detail. Otherwise track foreground, use the FX tracker or keyframe it [verified: RM ch.165].
- Refuse replacement when veil, hair or moving leaves cross most of the sky, or sun direction disagrees with faces. **Ask the creative director first**, and apply it to every shot in that scene or none [judgement].

### Fixing a matte, in order
Better source (key from log-managed, denoised image) → narrower selection → window → finesse → blur last.
Clean Black removes specks outside; Clean White fills holes inside; Blur softens but makes halos; In/Out Ratio moves the edge; Post-filter returns fine edge such as hair [verified: RM ch.137–138].

### Depth Map
Use Far and Near limits, or isolate a target depth with tolerance. Work in Faster, finish in Better [verified: RM ch.109 pp.2523–2525 for Fusion]. Use it for soft, small moves such as haze, not hard cut-outs [judgement].

### Tracking
Track windows both ways from a clear middle frame. If something passes in front, track either side and interpolate the gap; the manual gives this method for the Fusion tracker [verified: RM Fusion tracker chapter].

### Matte check across time (mandatory) [judgement]
Black-and-white highlight view exists partly to show how "chattery" a key is [verified: RM ch.137 p.3258]. Do it over time:
1. Render the **matte itself** as a B/W movie for the full shot plus handles.
2. For each frame compute area (mean of matte/255), centroid, and mean absolute difference from the previous frame.
3. Compare the difference with that of the *source* picture. Matte change without picture change is flicker.
4. Starting alarms, to be tuned on real clips: area jumps over 2% of frame between neighbours on a locked shot; any single-frame spike over 4× the shot's median difference; more than 5% of edge pixels toggling back and forth within three frames.
5. Watch matte and result at normal speed, then at 200% on the edge.
6. Exaggerate the correction (gain far down) for a check render. Faults hidden at 5% strength show at 50%, and compression can reveal them later.

**Failure signs:** halo at hairline, sky colour in leaves, crawling horizon, mask one frame late on fast movement, face brightness pulsing.

## 6. Official books: practices worth copying

**Colour (CG)**
- Order: normalise and balance, match shots, secondaries, look, output [lesson structure; verified].
- The skin indicator line is not a strict target; undertones differ and may lean red or yellow. A twisted or arced trace suggests a cast (p.133). There is no single skin standard; balance well, avoid overexposure and keep captured mid-tones (p.135). Skin saturation should not reach further than other hues on the vectorscope (p.136) [verified].
- The guide's lesson example places skin highlights around 50–75% on the waveform [verified: CG lesson 1]. **That is for its clip. Do not lift dark skin to that number.** Protect separation, highlight sheen and true undertone instead [judgement].
- Noise reduction check: use the A/B Difference highlight. If you see outlines of objects, it is eating detail (pp.364–365) [verified].

**Editing (EG)**
- Leave breathing space between soundbites so speech sounds natural and people can absorb it; cover gaps with B-roll (lesson 1, p.46) [verified]. This answers "cuts too fast" directly: **speech pace comes first, pictures fit around it.**
- Duplicate the timeline before refining (about p.77) [verified].
- Dialogue normally sits around −12 dBFS, inside −18 to −9 (p.514) [verified]. The YouTube preset targets −14 LUFS and −1 dBTP (p.578) [verified].
- Split edits (sound and picture cutting at different points) are part of the refining stage (from p.185) [verified]. By script, append video-only and audio-only parts with different ranges [judgement].

## 7. Performance, safety, delivery

### Performance
- Smart cache handles noise reduction, motion blur, Resolve FX and OFX nodes automatically. User cache only does what you flag, plus everything upstream [verified: RM ch.8 p.203]. Put heavy nodes early.
- Cache formats not marked HDR lose out-of-range highlights. Use 16-bit float, ProRes 4444/4444 XQ or DNxHR 444 [verified: RM pp.202–203]. This can fake "clipped sky".

### Backup
- Live Save is on by default. Also turn on Project Backups and Timeline Backups; **project backups exclude stills and LUTs** [verified: RM pp.111–113].
- Per session: save, `ExportProject(name, path, True)`, copy LUT/DCTL/DRX folders, export timeline as DRT and OTIO. Prefer this to `ArchiveProject`, which returned False or crashed in one 21.1 test [reported: LEDGER].
- Never delete an old timeline or version until the owner approves the new film [judgement].

### Delivery settings
| Use | Setting [judgement unless marked] |
|---|---|
| Master | ProRes 422 HQ, 3840×2160, 23.976, output size and retime at highest quality |
| Web | H.264 or H.265 from the master, high bitrate, −14 LUFS / −1 dBTP for YouTube [EG, verified] |
| Data levels | Auto [CG p.440, verified] |
| Tags | Colour space and gamma "Same as Project" [CG p.441, verified] |

- **Set frame rate before the first timeline exists.** `timelinePlaybackFrameRate` cannot be set by script [reported: LEDGER].
- **Data levels:** if the export is plainly darker or lighter than the viewer, test-render Video and Full [verified: CG p.440]. Monitor data-level settings affect SDI/HDMI output, not files [verified: RM pp.221–224].
- **Mac gamma shift:** the same file can look lighter in QuickTime than in Resolve. Tagging Rec.709-A leaves the transfer function unspecified so Apple's software maps it. Baking Rec.709-A into the picture is only for web copies, never broadcast or projection [verified: CG p.441]. **Do not "fix" it by darkening the grade**, a likely source of muddy films [judgement]. Check the preferences "Use Mac Display Color Profile for viewers" and "Viewers match QuickTime Player when using Rec.709 Scene" [verified: RM pp.105–106], and write down which are on.
- When measuring frames with ffmpeg, specify the matrix and range. A Rec.601 or full-range assumption shifts greens and skin and creates false faults [judgement].

### Script traps [reported: LEDGER unless marked]
- `hasattr()` reports methods that do not exist. Use `dir()` or the stub.
- Overlapping `AppendToTimeline` items: the earlier wins and the later is silently lost. **Save, re-read, compare counts.**
- Mixed frame rates round down and leave one-frame gaps. Scan for gaps in every track.
- `AddTransition` fails without handles; leave at least half the transition length on each side. Created transitions appear in the item list, so re-query indexes. Always state the duration.
- `SetProperty` on a clip with Inspector keyframes returned `True` and changed nothing.
- `SetLUT` looks only in the main LUT folder and configured paths. Call `RefreshLUTList()` after writing a LUT.
- `ExportStills` fails unless the Gallery panel is open on the Color page; for frames use `ExportCurrentFrameAsStill`. `GrabStill` switches page.
- `SetRenderSettings` layers over the loaded preset, so load a known video preset first. `MarkIn`/`MarkOut` are absolute record frames. An empty `CustomName` rejects the whole dictionary.
- Job status text is localised. Accept a render only if completion is 100, no error is given, and `ffprobe` confirms streams, duration, size, frame rate and tags.

### Finish check for every pass [judgement]
1. Item counts match the edit list; no gaps, offline media or missing-LUT overlay.
2. Render the full film, not stills. Watch it once at speed with sound and no pausing.
3. Second watch, with notes by timecode. Then sample frames for measurement.
4. For each graded shot check the first, middle, last and brightest frame, plus the neighbours on either side of each cut.
5. Run the matte test on each masked shot.
6. Compare with the previous approved version side by side.

## 8. Does anything need buying?
Nothing found here is essential. Studio is required for the scripting and for several tools named above; free transforms exist [verified: KELLY-CM; NOTES 21.1]. The best investment is **one hand-building session** for the node tree in §3 with one group per camera format, tested on dark skin in shade, midday sun, tungsten interior, coloured LED and a bright sky [judgement]. CineDream should occupy the `LOOK` stage only, once its expected input space is known; it must not also convert camera log if `IN_CST` already does [judgement].

## Sources
- **RM**: DaVinci Resolve 21.1 Reference Manual, Blackmagic Design: https://documents.blackmagicdesign.com/UserManuals/DaVinci_Resolve_21.1_Reference_Manual.pdf
- **CG**: Colorist Guide to DaVinci Resolve 20: https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-20-Colorist-Guide.pdf
- **EG**: Editor's Guide to DaVinci Resolve 20: https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-20-Editors-Guide.pdf
- **NOTES** (Blackmagic release notes): [21.1](https://www.blackmagicdesign.com/support/content/readme/baf7c071c0524fbf8ccc961925c9f443), [21.1.1](https://www.blackmagicdesign.com/support/content/readme/62817b75bdf744718e93909ca6d58f0d), [21.1.2](https://www.blackmagicdesign.com/support/content/readme/1dcfa6f38ebc4031a3a8561eea3aeee3), [21.2](https://www.blackmagicdesign.com/support/content/readme/630fd2cb208a46df9493de661a76628a)
- **Newsshooter**, 21.2.1 list: https://www.newsshooter.com/2026/12/02/blackmagic-design-davinci-resolve-21-2-1/
- **Digital Production**, 21.1.1: https://digitalproduction.com/2026/10/06/davinci-resolve-21-1-1/
- **API**: scripting README mirror, v21.0.4: https://extremraym.com/cloud/resolve-scripting-doc/
- **STUB**: 21.1 stub extract, in the references of https://github.com/akahoz94/davinci-21-chinese-manual
- **LEDGER**: community API limits, live-tested: https://raw.githubusercontent.com/samuelgursky/davinci-resolve-mcp/main/docs/reference/api-limitations.md
- **ISM**: native MCP server inspection: https://github.com/ismael-joffroy-chandoutis/comfyui-cinema-pipeline/blob/main/docs/12-davinci-resolve-native-mcp.md
- **KELLY-CM**: Cullen Kelly, "How to color manage in 2026" (full transcript read): https://www.youtube.com/watch?v=j4fvQPJsMv4
- **KELLY-LINEAR**: Cullen Kelly, "My A-Z guide to grading in linear" (full transcript read): https://www.youtube.com/watch?v=FpcE-mlB6Q4
- **MOSTYN**: Darren Mostyn, "The BEST Node Tree for ANY Camera" (full transcript read): https://www.youtube.com/watch?v=kdTMRQP_V7E ; 2025 DRT video, description only: https://www.youtube.com/watch?v=AW42k79BnuI
- **AHLEN**: NEV → R3D rename: https://www.michaelahlen.com/writing/unlocking-red-s-workflow-in-nikon-n-raw-the-nev-r3d-hack
- **CINEMATOOLS**, N-RAW processing (sells N-Log LUTs): https://www.cinematools.co/blog/n-raw-processing
- **UMU**: umu_tokyo on note.com, R3D NE in Resolve: https://note.com/umu_tokyo/n/nf4fc24aeed66
- N-RAW dissent and the Rec.2020/N-Log pairing were seen only in search summaries of [DPReview](https://www.dpreview.com/forums/threads/r3d-ne-is-n-raw.4815883/) and other forum threads.

## Could not verify
- **Anything on a live Mac install.** No call, node tree or threshold here was run. The matte alarm numbers are my starting guesses.
- The scripting changes in 21.2 and 21.2.1, the exact 21.1.1 "all node layers" argument and the async method names. Read the installed stub.
- Whether ledger limits measured on 19.1–21.1 still hold in 21.2.1, including click-free Magic Mask.
- Which controls Resolve shows for N-RAW video, and whether blue clipping is fixed in 21.x. Blackmagic's forum, DPReview and Nikon's regional page returned 403.
- Whether R3D NE obeys every documented R3D control, including ISO highlight behaviour.
- Whether `SetCDL` on a Linear-gamma node gives exact stops, and whether a DRX applied by script restores Magic Mask tracking. The manual says only that Magic Mask does not transfer through the DRX OFX renderer plug-in (p.4319).
- Keyframe calls (`SetKeyframeInterpolation` and similar) appear in the ledger but not in the README mirror.
- CineDream's expected input space and whether scripts can drive it.
- No video on Nikon raw or sky work was read: those two vidIQ searches returned nothing.
