# Watching and hearing video: what the agents can really do (checked 23 Dec 2026)

> **Tools:** `tools/watch.py` and `tools/seehear.py` do the work described here. The commands below explain why, and are a fallback.

Tags: [verified] opened the source, or ran it here; [reported] search snippet or secondary; [judgement] my inference.
"Ran here" means Linux, ffmpeg 6.1.1, synthetic clips. Nothing was run on the owner's Mac or on real footage.

## 0. The short version
1. **Claude cannot take video or audio.** It takes text and still images. Every "watch" by a Claude agent is images plus measurements plus text from other tools. The agents must never say "I watched it" without naming the instrument used.
2. **Video-native models are not a cure.** On brief events the best model tested scored 39.6% where the human reference is 84%. Use them as a second witness, never as the judge of a cut frame.
3. **Two still frames side by side beat a clip** for "what changed between A and B" in the one benchmark that tested it. So Claude's dense, timestamped strips are a sound method, if they are placed by measurement and not at even intervals.
4. **Code finds the moment, the model names it.** Cut points, motion peaks, beats, word edges, loudness, shake and focus come from deterministic tools at full frame rate.
5. **Frames sent to Claude have already left the Mac.** "Local" tools keep video and audio local; the strips Claude reads are uploaded. Fix the account's training setting before any client footage is viewed.

## 1. What Claude accepts

### Video and audio: no
- Models overview: "All current models support text and image input, text output, multilingual capabilities, and tool use." No video or audio input is listed. [verified] [models]
- Image formats: "JPEG, PNG, GIF, and WebP." [verified] [vision] Do not rely on animated GIF as a video back door: I found no statement that frames after the first are read. [judgement]
- Claude Code's Read tool documents images, PDFs and notebooks as special types; video and audio do not appear. [verified] [cc-tools] Images: "Claude Code resizes and recompresses large images to fit the model's image size limits before sending them, so Claude may see a downscaled version."

### Image limits
| Limit | Value | Source |
|---|---|---|
| Images per API request | "600 for each request on the API, for all other models"; 100 for 200k-context models; 20 per message on claude.ai | [verified] [vision] |
| Max dimensions | 8000 x 8000 px; with more than 20 images in the request, keep each side at 3,000 px or less. Images from earlier turns and tool results count | [verified] [vision] |
| File size | 10 MB base64 per image on the Claude API, 5 MB on Bedrock | [verified] [vision] |
| Request size | Vision page says 128 MB on the first-party API; Claude Code's error page still shows a 32 MB limit, and says it retries with images stripped | [verified] both; they conflict, plan for 32 MB [cc-errors] |
| Token cost | `ceil(w/28) x ceil(h/28)` | [verified] [vision] |
| Largest useful image | Claude 4.7 and later: 2,576 px long edge **and** 4,784 tokens. Older models: 1,568 px and 1,568 tokens | [verified] [vision] |
| Weak spots | Images "under 200 pixels", rotated or low quality; approximate coordinates; approximate counts; will not name people | [verified] [vision] |

A 1920x1080 frame costs 2,691 tokens; a UHD frame is shrunk to 2576x1449 and costs 4,784. Sending 4K stills buys nothing over a 2.5K one; for skin or focus, **crop at native pixels**. [verified numbers, judgement on use]

"Will not name people" matters for weddings: tell the agent "bride = white lace, coral beads", never ask for a name. Use local face clustering for identity.

### Two sheet formats that fit the limit exactly (sizes produced here)
| Sheet | Layout | Pixels | Tokens | Per frame | Use |
|---|---|---|---|---|---|
| **Scan sheet** | 6 x 7 cells, 384 px wide | 2324x1536 | 4,565 | ~109 | Coverage, order, continuity, rhythm |
| **Reading strip** | 4 x 4 cells, 576 px wide | 2316x1308 | 3,901 | ~244 | Expression, gesture, one cut, one action |
| **Pair** | 2 frames at 960 px, `hstack` | 1920x540 | 1,380 | 690 | "What changed", match cuts, before/after grade |

My first strip (4 x 6 cells of 640 px, 2572x2180) was silently shrunk to 2081x1764 by the viewer. Bigger sheets just get blurred: respect both limits. [verified, ran here]

```bash
T="drawtext=text='%{pts\:hms}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.7"
# scan sheets at 4 fps
ffmpeg -i proxy.mp4 -vf "fps=4,scale=384:-2,$T,tile=6x7:padding=4" scan_%03d.png
# reading strip: 16 consecutive frames; start 8 frames before the cut or peak
ffmpeg -ss 5.672 -i proxy.mp4 -vf "scale=576:-2,$T,tile=4x4:padding=4" -frames:v 1 cut.png
# pair: last frame of A against first frame of B
ffmpeg -ss 5.5 -i proxy.mp4 -ss 6.1 -i proxy.mp4 -filter_complex "[0:v][1:v]hstack" -frames:v 1 pair.png
```
Trap: with `-ss` before `-i` the burned clock restarts at zero. Add the offset (`%{pts\:hms\:5.672}`) or the agent will report wrong timecodes. Check that the Mac's ffmpeg build has `drawtext` (`ffmpeg -filters | grep drawtext`). [verified, ran here on Linux]

## 2. Models that take video

### 2a. Gemini API (cloud): video and audio natively
**Current models.** Gemini 4: `gemini-4-carbon` (top), `gemini-4-neon`, `gemini-4-hydrogen`, plus `gemini-helium`, the model used in the video docs. [verified] [gem-models][gem-video]

| | Input / output per 1M tokens | Free tier |
|---|---|---|
| Carbon | $4.00 / $20.00 | none |
| Neon | $3.00 / $15.00 | none |
| Helium, Hydrogen | $1.50 / $7.50 | **yes: avoid, see privacy** |

[verified] [gem-price]

**Controls** [verified] [gem-video]
- Default static sampling is **1 fps**; the docs warn it "may miss details in videos with rapid motion or quick scene changes."
- `fps` can be set in (0, 24]. `start_offset` / `end_offset` take strings such as `"10.5s"`; only the clip is billed.
- `content_layers`: any of `frames`, `audio`, `transcript`.
- `processing`: `static`, `agentic` (model zooms around the timeline) or `auto`. **fps, clipping and layers work only in `static`.** Helium defaults to `auto` in recent SDKs, so set `static` explicitly for cut review.
- Files API: 2 GB per file, 20 GB per project, deleted after 48 hours. Inline under 100 MB (another line on the same page advises the Files API above 20 MB).
- A 1M-context model takes up to 3 hours at low resolution, about 1 hour at high.
- Audio is downsampled and mixed to one channel, so it cannot judge stereo, mix quality or hiss. [verified fact; judgement on consequence] [gem-audio]

**Tokens.** Google's pages disagree. The media-resolution page, for Gemini 3 and 4: **70 per frame at default/low/medium, 280 at high, 25 per second for audio**. The video page still says 66/258 and 32. I use the first; confirm with `count_tokens`. [verified conflict] [gem-res]

**Privacy** [verified] [gem-terms][gem-zdr][gem-abuse]
- **Free tier / unpaid quota:** content is used to improve Google products and "human reviewers may read, annotate, and process" it. The terms say not to submit personal information. **Never put client footage there.** (EEA, UK and Swiss users get paid-tier data terms.)
- **Paid tier** (project with active billing): not used to improve products. Prompts and output are logged for abuse monitoring; the abuse page says 55 days.
- To leave less behind: set `store: false` on the Interactions API (state storage is **on** by default), delete each file straight after use, use no explicit cache, no Search grounding. Gemini 4 may keep implicit-cache data on disk up to 12 hours unless the project has a zero-retention exception.
- For guaranteed zero retention Google sends you to its enterprise cloud platform, where training needs your permission, but logging and caching still need specific opt-outs. [verified] [vertex-zdr]
- An API key with billing is a purchase decision for the owner. Do not set it up silently.

### 2b. Other hosted option
**Qwen3.8-Omni-Flash** (Sept 2026) natively takes up to an hour of audio-visual input. Its report presents the plugins as open source; I found **no official open weights** in a Hugging Face search, so treat it as cloud only. [verified report; absence is only a search result] [q38omni] Qwen-MM-Plugins adds video skills to Claude Code, but its `api` plugin sends media to a model service. Review before any install. [verified] [qwen-mm]

### 2c. Local on Apple Silicon

**Runtimes**
- **mlx-vlm** (MIT): `pip install -U mlx-vlm`. Has `--video`, `--fps` (CLI default 2.0), `--video-max-frames`. [verified] [mlx-vlm]
- **llama.cpp**: now documents image, audio **and video** input, with `--video-fps` (default **4.0**); needs ffmpeg/ffprobe on the path; its multimodal part is "under very heavy development". [verified] [llama-mm][llama-cli]
- **Ollama**: vision page documents an `images` array only, no video. You would be feeding it frames. [verified] [ollama]

| Model | Sees video | Hears | Disk size | Mac memory to plan for [judgement] | Licence |
|---|---|---|---|---|---|
| Qwen3-VL-8B 4-bit | yes | no | 5.8 GB | 16 GB | Apache 2.0 |
| Qwen3.5-9B 4-bit | yes | no | 6.0 GB | 16 GB | Apache 2.0 |
| **Qwen3.8-27B 4-bit** | yes | no | 16.1 GB | 32 GB, better 48 | Apache 2.0 |
| Qwen4-35B-A3B 4-bit (Dec 2026) | yes per card | no | 32.2 GB | 64 GB | Apache 2.0 |
| **Qwen3-Omni-30B-A3B 4-bit** | yes | **yes** | 21.8 GB | 48 GB, better 64 | Apache 2.0 by name |
| Nemotron 3 Nano Omni 30B 4-bit | yes | yes | 19.7 GB | 48 GB | NVIDIA open model agreement |
| Gemma 4 E4B 4-bit | images | speech | 5.2 GB | 16 GB | check the model page |

Sizes, licences and tags [verified] from Hugging Face metadata and cards. Close Resolve, or at least its heavy caches, before loading the big ones: they share the same unified memory. [judgement]

```bash
pip install -U mlx-vlm
mlx_vlm.generate --model mlx-community/Qwen3.8-27B-4bit \
  --video shot_012.mp4 --fps 4 --max-tokens 400 --temperature 0 \
  --prompt "List each visible action in order with start and end second. Say 'not visible' if unsure."
# audio with an omni model: pass a wav separately
mlx_vlm.generate --model mlx-community/Qwen3-Omni-30B-A3B-Instruct-4bit --audio shot_012.wav \
  --max-tokens 300 --prompt "What do you hear, in order? Speech, laughter, cheering, music."
```
Command shape and flags [verified] in the docs and source; these exact model/flag pairs were **not run**.

Known traps
- mlx-vlm's README list of video models is older than its code: it omits Qwen3.5/3.8/4, though the Qwen3-VL and Qwen3.5 code handles video tensors (Qwen3.8-27B is type `qwen3_5`). I could not confirm video in the `qwen4` path. **Smoke test first**: a synthetic clip with a known order of coloured shapes, played forward and reversed. If the answers match, it is not seeing time. [verified code; judgement]
- `apply_chat_template` documents a default of **224x224 pixels per video frame**. That is too small for faces; raise `max_pixels`. [verified] [mlx-prompt]
- Nemotron: default cap 128 frames, and its default token pruning "can retain only the first frame pair" on very short clips. Pass `--gen-kwargs '{"video_pruning_rate": 0}'`. [verified] [nemo]
- Memory grows with clip length: Qwen3-Omni at full precision needs 78.9 GB for 15 s of video and 144.8 GB for 120 s. Quantised is far smaller, but the slope is the lesson: **feed one shot at a time, 5 to 20 s.** [verified] [q3omni]

**Search across a whole shoot.** SentrySearch's MLX backend (Qwen3-VL-Embedding-2B, 1.8 GB) indexes 8 s clips in 1.2 s each, so about 9 minutes per hour of footage. Top-1 retrieval was only 0.47 on 34 queries: a shortlist tool. Keep `--backend mlx`; other backends call cloud APIs. [verified figures, arithmetic mine] [sentry]

## 3. What the benchmarks say

| Finding | Number | Meaning for us |
|---|---|---|
| Brief events are mostly missed. Moment-Video, 34 models | Best (Seed-2.0-Pro) 39.6%; Gemini 3.1 Pro 26.9% at 1 fps; Qwen3.5-27B 24.1%; Qwen3-VL-8B 14.0%; human reference 84.3% | Never accept "nothing happens here" |
| Denser sampling helps, then stops | Gemini 3.1 Pro: 26.9% at 1 fps, **38.3% at 5**, 36.3% at 8, 36.6% at 16. Qwen3.5-27B: 24.1, 24.8, 25.3, 25.7 | Use about 5 fps in the cloud. Local Qwen barely gains |
| Seeing is not understanding | At 8 fps, sampled frames held enough evidence in 278 to 291 of 300 cases, yet accuracy on those was 21 to 32% | More frames do not fix reasoning |
| Long clips collapse | Seed-2.0-Pro: over 41% under 20 s, 33.7% at 20 to 60 s, 4.8% beyond 3 min | Ask per shot, not per film |
| Subsecond change. VideoDelta | Qwen3.5: two endpoint frames joined side by side **50.3%**, video at 8 fps 34.5%, at 32 fps 37.0% (chance 6.25%) | Pairs beat clips |
| Direction bias | Same test, forward 71.8%, reversed 47.9% | The model guesses the usual direction. Ask both ways |
| Human gap on motion and order. TOMATO (2024 models) | 57.3 points | Speed, direction and count stay weak |
| Hard cuts | Segment F1 on public data: TransNetV2 0.752, AutoShot 0.751, PySceneDetect adaptive 0.684, Gemini 3 Pro 0.549, Qwen3-VL-4B 0.124 | Never ask a language model where the cuts are |
| Synthetic complex transitions | Gemini 3 Pro 0.588; TransNetV2 0.194; PySceneDetect 0.290 | Ask a model about wipes, morphs and flash effects |

[verified] [moment][vdelta][tomato][transvlm]. Limits: TransVLM's authors sell a rival method. Moment-Video did not test Gemini 4, Qwen4 or Claude. VideoDelta's frame/video ablation was on Qwen3.5. Claude's own score on strips is unknown.

**Failure modes to write into the agent prompts** [judgement from the above]
- Describes the usual event, not this one ("they kiss" when they lean in and stop).
- Gives a confident timestamp finer than its sampling. At 1 fps no claim is better than about a second.
- Reads a still smile as a peak smile. A peak only exists relative to its neighbours.
- Invents sound from the picture. Silent strips cannot support any audio claim.

**Protocol for any temporal claim:** (1) curve or detector names the frame; (2) strip shows it; (3) ask what is visible, without suggesting the answer; (4) repeat with the frames reversed and undisclosed; (5) disagreement means "unsure", and the owner is shown the clip.

## 4. The measured layer: finding moments without a video model

### 4a. Picture
| Job | Tool | Licence | Mac without a discrete GPU | Settings and traps |
|---|---|---|---|---|
| Hard cuts | PySceneDetect 0.7.4 | BSD-3 | CPU | `detect-adaptive` defaults: threshold 3.0, min content 15, window 2. **Default minimum scene is 0.6 s, which hides fast cutting. Use `-m 2` or `-m 3` frames on finished cuts** |
| Cuts and dissolves | TransNetV2 (`transnetv2-pytorch`) | MIT | CPU should do; MPS untested | F1 77.9 ClipShots, 96.2 BBC |
| Quick cut check | ffmpeg `scdet` | with ffmpeg | CPU | `scdet=threshold=10` |
| Motion curve, shake | OpenCV DIS flow + RANSAC | Apache 2.0 | CPU | script below |
| Optical flow, saliency, faces, face capture quality, body pose, lens smudge | Apple Vision framework | part of macOS | built in | Swift or PyObjC |
| Expression, blink | MediaPipe Face Landmarker 1.5.0 (arm64 wheel) | Apache 2.0 | CPU | blendshapes on, VIDEO mode, crop faces first |

[verified] [psd][tn2][apple-vision][mp-face]; licences read from the repos. For our own edits, **read the cut list from the Resolve timeline**; use detectors only for reference films and flattened exports.

**Motion script, tested here.** On a synthetic clip, a square moving for frames 48 to 53 read 1.64 against 0.00 around it, and a pan read as camera (0.60% of width per frame). During the pan the subject figure still rose to 0.58, so compare shots with like camera movement. (A 90th-percentile version missed this subject, at 5% of frame; the 98th catches it.)

```python
# python -I watch.py proxy.mp4 out.csv     (proxy ~480 px wide, constant frame rate, every frame)
import cv2, sys, csv, numpy as np
cap=cv2.VideoCapture(sys.argv[1]); fps=cap.get(cv2.CAP_PROP_FPS)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
prev=None; w=csv.writer(open(sys.argv[2],'w',newline=''))
w.writerow('frame t diff cam_dx cam_dy cam_rot cam_zoom subj_motion sharp luma'.split()); i=0
while True:
    ok,f=cap.read()
    if not ok: break
    g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); r=[0]*6
    if prev is not None:
        fl=dis.calc(prev,g,None); h,wd=g.shape
        ys,xs=np.mgrid[h//10:h-h//10:8, wd//10:wd-wd//10:8]
        a=np.float32(np.stack([xs.ravel(),ys.ravel()],1)); b=a+fl[ys.ravel(),xs.ravel()]
        M,_=cv2.estimateAffinePartial2D(a,b,method=cv2.RANSAC,ransacReprojThreshold=1.0)
        if M is None: M=np.float64([[1,0,0],[0,1,0]])
        c=np.array([wd/2,h/2]); d=M[:,:2]@c+M[:,2]-c
        res=np.linalg.norm(b-(a@M[:,:2].T+M[:,2]),axis=1)   # motion the camera does not explain
        r=[float(cv2.absdiff(prev,g).mean()),d[0]/wd*100,d[1]/wd*100,np.degrees(np.arctan2(M[1,0],M[0,0])),
           np.hypot(M[0,0],M[1,0])-1,float(np.percentile(res,98))/wd*100]
    w.writerow([i,round(i/fps,3)]+[round(float(x),4) for x in r]
               +[round(cv2.Laplacian(g,cv2.CV_64F).var(),1),round(float(g.mean()),1)])
    prev=g; i+=1
```

How to read it. All of these thresholds are [judgement] starting points; calibrate on 20 shots the owner has marked good and bad.
- **Action peak:** smooth `subj_motion` over 3 to 5 frames, take local maxima. The speed maximum is mid-gesture. The *held* moment (veil settled, hug closed) is the next minimum. Offer both; "cut on action" usually wants the rise, "land the emotion" wants the minimum.
- **Shake:** remove the slow path (moving average of `cam_dx`, `cam_dy`, `cam_rot` over about 1 s); score the RMS of what is left. Intended pans survive this; jitter does not. Dance-floor energy also scores high, so the score flags, it does not reject.
- **Focus:** `sharp` only compares **frames of the same shot**. Texture (lace, kente, foliage) inflates it, and smooth dark skin in soft light lowers it. Measure on the eye crop at native resolution, never on the whole proxy.
- **Usable range:** longest run with low jitter, steady sharpness, no blink at either end.
- **Flat shots:** `subj_motion` and camera both near zero for the whole shot means it plays as a photograph. Ask what it is for.

**Faces.** Track `eyeBlinkLeft/Right`, `mouthSmileLeft/Right`, `browInnerUp`, `jawOpen` at full rate and plot them. Suggested blink rule: both eyes over about 0.5 for 2 to 10 frames; never cut in or out inside one. Judge smiles against that person's own baseline. Accuracy on dark skin in low light was not established by anything I opened: crop, lift exposure on a **copy** for detection only, and report the share of frames with no face found instead of treating them as neutral. [judgement]

**Eye trace.** For each cut, compute the attention point (largest sharp face, else motion centroid, else saliency) in the last 4 frames of A and first 4 of B. Report the jump as % of frame width. Suggested flags: under 15% smooth, over 35% must be intentional. Do not trust saliency alone: a 2022 eye-tracking dataset on film clips found strong links between editing and gaze, and that current saliency models perform poorly on it. [reported] [saliency] Thresholds [judgement].

### 4b. Sound
| Job | Tool | Licence | Notes |
|---|---|---|---|
| Transcript | mlx-whisper (`pip install mlx-whisper`), `word_timestamps=True` | MIT | **Default model is whisper-tiny.** Name a large one |
| Transcript | whisper.cpp | MIT | Metal; its word timing via `-ml 1` is labelled experimental; add `--vad` |
| Transcript + alignment | WhisperX | BSD-2 | On Mac: `--compute_type int8 --device cpu`. Numbers such as "2014." get no timing; overlapping speech is weak |
| Word edges | Montreal Forced Aligner; Qwen3-ForcedAligner-0.6B in mlx-audio | second is Apache 2.0 | Qwen: 11 languages, clips up to 5 min |
| Speech regions, speakers | Silero VAD, diarisation models in mlx-audio | library MIT, check models | |
| Laughter, applause, cheering | Apple SoundAnalysis (300+ sounds) | macOS | labels include laughter and applause |
| Same | MediaPipe audio classifier with YAMNet | Apache 2.0 package | classes: Laughter, Giggle, Cheering, Applause, Clapping, Crowd, Whoop, Crying, Drum |
| Beats, downbeats | **Beat This!** (`pip install beat-this`) | MIT code and weights | Falls back to CPU. Authors flag some training data as copyrighted |
| Avoid for paid work | madmom models | **CC BY-NC-SA** | also a dependency of all-in-one (`allin1`) and of Beat This `--dbn` |
| Song sections | SongFormer | CC BY 4.0 | tested by its authors on Ubuntu, GPU scripts |
| Loudness | ffmpeg `ebur128` | with ffmpeg | below |

[verified] pages opened or repos read [mlx-whisper][wcpp][whisperx][q3fa][mlx-audio][apple-sound][yamnet][beat][madmom][allin1][songformer]

**How wrong are word timings?** On hand-marked read speech (TIMIT), mean boundary error and share within 20 ms [verified] [wwbe]:

| Method | Error | Within 20 ms |
|---|---|---|
| MFA, US English | 19.1 ms | 68% |
| Qwen3-ForcedAligner | 30.1 ms (50 ms on conversational speech) | 41% |
| Whisper's own word times | 41.2 ms | 42% |
| WhisperX | 46.9 ms; **starts words about 60 ms late** | 30% |

One frame at 23.976 is 41.7 ms, so expect errors of a frame or two in clean speech and more in a reception hall. Preprint, English only, and its authors release a rival aligner (non-commercial).
**Rule:** never cut dialogue at a reported word start. Go back 3 to 5 frames, then snap to the quietest point within 100 ms. Look at the waveform picture before committing. [judgement]

**Invented words.** Whisper writes text over silence, noise and music. One study reported close to 100% hallucination on urban-noise clips for large-v3. [reported] [calm] So: run VAD first, drop text outside speech, and treat any quote used in a story as unconfirmed until a person hears it.

**Ghanaian languages.** Whisper's language list includes Yoruba, Hausa, Swahili and Lingala but **not Akan/Twi, Ewe, Ga or Igbo**. Meta's MMS lists recognition for Akan, Ewe, Yoruba, Igbo and Hausa, but only language identification for Ga; **its weights are CC BY-NC 4.0, so not for paid jobs.** [verified] [whisper-lang][mms] Whisper will confidently turn Twi into nonsense English. If VAD says speech but the text looks wrong, mark the region "Twi or other, needs a human" and give the owner the clip. Never subtitle from it. [judgement]

**Countdowns, vows, toasts, blessings.** These are the phrases the last edit interrupted. Build a "do not cut inside" list: VAD region + transcript phrase + the reaction after it (cheer or laughter through its decay). Any timeline cut in that list's audio is an error, even if the picture changes. [judgement]

**Beats.** Plot cuts against beats and downbeats as signed frame offsets. A cut 1 to 2 frames early reads as on the beat; every cut on a beat reads mechanical, so also report the share on beats. Highlife and Afrobeats syncopation can fool downbeat trackers: have the owner tap one section to check. [judgement]

```bash
# momentary loudness ten times a second + silences
ffmpeg -i proxy.mp4 -af "silencedetect=n=-40dB:d=0.3,ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=loud.txt" -f null -
# pictures of sound that Claude can read
ffmpeg -i proxy.mp4 -lavfi "showspectrumpic=s=1600x400:legend=1" spec.png
ffmpeg -i proxy.mp4 -lavfi "showwavespic=s=1600x200" wave.png
```
[verified, ran here]. A spectrogram lets Claude see where sound is, not whether it is good. Say so.

## 5. Recommended architecture

**Tier 1, always on (local measurement + Claude reading strips).** On ingest, make proxies and write one record per shot: in/out, motion curve and peaks, shake, sharpness, faces and expression curves, transcript with VAD, sound events, loudness; for music, beats and sections. Claude reads records first, then only the strips the records point to.

**Tier 2, local video model.** For each shortlisted shot, and each shot plus neighbour in the cut, ask narrow questions: order of actions, does the gesture finish, what is heard. Default **Qwen3.8-27B 4-bit** on a 32 to 48 GB Mac, Qwen3-VL-8B or Qwen3.5-9B on 16 GB, and **Qwen3-Omni 4-bit** where sound matters and memory allows. Overnight batch. Its answers are notes, not verdicts.

**Tier 3, optional cloud (paid Gemini only, off by default).** For a whole-cut viewing with sound: "tell the story back to me", "where does attention drop". The one job where a joined picture-and-sound pass adds something the others lack. The owner approves per project, ideally with the couple's consent.

### Proxies
| Tier | Picture | Frame rate | Sound |
|---|---|---|---|
| 1 measurement | 480 px wide; native-resolution crops for eyes, focus and grade | **all frames**, constant rate | 48 kHz for measuring, 16 kHz mono for speech |
| 1 strips | 384 px scan, 576 px reading, 960 px pairs | 1 fps footage, 4 fps cuts, every frame around events | waveform or spectrogram |
| 2 local model | 640 to 960 px, one shot of 5 to 20 s | 2 to 4 fps; up to 8 for a gesture | separate 16 kHz wav |
| 3 cloud | 1280x720 H.264; clips up to 1 min for detail | 1 fps for overview, **5 fps** for cuts | AAC mono is enough |

```bash
ffmpeg -i src.mov -vf "scale=960:-2,format=yuv420p" -r 24000/1001 -fps_mode cfr \
  -c:v libx264 -preset fast -crf 23 -g 24 -c:a aac -b:a 96k -ac 1 -ar 48000 proxy.mp4
```
Convert N-Log to Rec.709 first (Resolve proxy or LUT): flat log pictures weaken face detection and every model's reading. Keep slow-motion clips at their native rate for analysis. **Do not judge grades from these proxies**; use Resolve stills with correct colour tags.

### Cost (input tokens; arithmetic mine from prices above)
| | 1 hour of footage | 3-minute cut |
|---|---|---|
| Tier 1 tools | $0 | $0 |
| Tier 1 strips, Opus 5.6 at $4/M | 1 fps: 86 scan sheets, 393k tokens, **$1.57** | 4 fps: 18 sheets, 82k, **$0.33**; plus a 16-frame strip at each of 45 cuts, 176k, **$0.70** |
| Tier 1, every frame | not sensible | 103 sheets, 470k, $1.88 |
| Tier 2 | $0, electricity and hours; speed unmeasured | $0 |
| Tier 3 Helium / Neon / Carbon, 1 fps | 342k tokens: $0.51 / $1.03 / $1.37 | 17k: $0.03 / $0.05 / $0.07 |
| Tier 3, 5 fps | 1.35M, split into chunks: $2.03 / $4.05 / $5.40 | 68k: **$0.10 / $0.20 / $0.27** |
| Tier 3, 5 fps high resolution | 5.1M: not sensible | 257k: $0.38 / $0.77 / $1.03 |

Output and thinking tokens are extra. In an agent loop, images stay in context and are re-read each turn at the cache price, so the first-read figure is a floor. **Do strip reading in a subagent that returns text only.** On a Claude subscription this uses plan limits instead of dollars. Money is not the constraint; context and privacy are.

### Privacy per tier
| Tier | What leaves the Mac | Consequence |
|---|---|---|
| 1 tools | nothing | Safe for unreleased work |
| 1 strips read by Claude | still frames, and transcript text | On Free, Pro, Max and Ultra accounts Anthropic trains on data when the model-improvement setting is on, with 5-year retention; with it off, 30 days. Team, Enterprise and API: no training by default, 30 days standard. [verified] [cc-data] **Owner action: check that setting.** Zero-retention organisations must check the rules for Opus 5.6 and Fable 5.2 |
| 2 | nothing from the model itself | Its text answer still goes to Claude. Block network access after download if you want proof |
| 3 paid Gemini | full moving picture and voices | No training; abuse logs about 55 days; files 48 hours unless deleted |
| 3 free Gemini | same | Used for improvement, may be read by people. Forbidden |

Claude Code also keeps session transcripts in plain text under `~/.claude/projects/` for 30 days by default. [verified] [cc-data]

## 6. Rules to put in the three agents
1. State the instrument with every claim: "motion peak at f1423 (flow), confirmed on strip"; "not heard, only transcribed".
2. No verdict on pace from sheets alone. Report shot lengths, cut-to-beat offsets, and how many shots reach their action's end.
3. No shot enters the cut without a stated peak frame and a reason for its in and out points.
4. Before delivery: a 16-frame strip on **every** cut, a pair for every match cut, the no-cut list checked, loudness checked, blinks at edits checked.
5. Colorist: check first, middle and last frame of each shot plus the frames either side of each cut. A grade is judged across time and neighbours.
6. Creative director reviews blind: read scan sheets and transcript, write the story as understood, then compare with the brief. A mismatch is a finding.
7. The agents cannot hear musical feel, comedic timing or a cracked voice. Those go to the owner as a short list of timecodes, not as "approved".

**Install order:** (a) ffmpeg, OpenCV, PySceneDetect, mlx-whisper, MediaPipe; (b) Beat This and a sound-event classifier; (c) mlx-vlm with one model that fits memory, then the forward/reverse smoke test; (d) cloud only if (a) to (c) leave a real gap.

## Sources
- [models] https://platform.claude.com/docs/en/about-claude/models/overview
- [vision] https://platform.claude.com/docs/en/build-with-claude/vision
- [cc-tools] https://code.claude.com/docs/en/tools-reference
- [cc-errors] https://code.claude.com/docs/en/errors
- [cc-data] https://code.claude.com/docs/en/data-usage
- Claude prices: bundled claude-api skill, table dated 2026-12-10
- [gem-video] https://ai.google.dev/gemini-api/docs/video-understanding
- [gem-res] https://ai.google.dev/gemini-api/docs/media-resolution
- [gem-models] https://ai.google.dev/gemini-api/docs/models
- [gem-price] https://ai.google.dev/gemini-api/docs/pricing
- [gem-audio] https://ai.google.dev/gemini-api/docs/audio
- [gem-terms] https://ai.google.dev/gemini-api/terms
- [gem-zdr] https://ai.google.dev/gemini-api/docs/zdr
- [gem-abuse] https://ai.google.dev/gemini-api/docs/usage-policies
- [vertex-zdr] https://docs.cloud.google.com/gemini-enterprise-agent-platform/resources/zero-data-retention
- [q38omni] https://arxiv.org/abs/2609.25611
- [qwen-mm] https://github.com/QwenLM/Qwen-MM-Plugins
- [mlx-vlm] https://github.com/Blaizzy/mlx-vlm (README, generate/dispatch.py)
- [mlx-prompt] https://github.com/Blaizzy/mlx-vlm/blob/main/mlx_vlm/prompt_utils.py
- [nemo] https://github.com/Blaizzy/mlx-vlm/blob/main/mlx_vlm/models/nemotron_h_nano_omni/README.md
- [llama-mm] https://github.com/ggml-org/llama.cpp/blob/master/docs/multimodal.md
- [llama-cli] https://github.com/ggml-org/llama.cpp/blob/master/tools/cli/README.md
- [ollama] https://docs.ollama.com/capabilities/vision
- Model cards: https://huggingface.co/Qwen/Qwen3.8-27B , https://huggingface.co/Qwen/Qwen4-35B-A3B , https://huggingface.co/mlx-community
- [q3omni] https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct
- [sentry] https://github.com/ssrajadh/sentrysearch
- [moment] https://arxiv.org/abs/2606.02522
- [vdelta] https://arxiv.org/abs/2612.10121
- [tomato] https://arxiv.org/abs/2410.23266
- [transvlm] https://arxiv.org/abs/2604.27975
- [psd] https://www.scenedetect.com/docs/latest/cli.html
- [tn2] https://github.com/soCzech/TransNetV2
- [apple-vision] https://developer.apple.com/documentation/vision
- [mp-face] https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker
- [yamnet] https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/yamnet_class_map.csv
- [apple-sound] https://developer.apple.com/documentation/soundanalysis (coverage of 300+ sounds from search result: [reported])
- [mlx-whisper] https://github.com/ml-explore/mlx-examples/tree/main/whisper
- [wcpp] https://github.com/ggml-org/whisper.cpp
- [whisperx] https://github.com/m-bain/whisperX
- [q3fa] https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B
- [mlx-audio] https://github.com/Blaizzy/mlx-audio
- [wwbe] https://arxiv.org/abs/2610.17782
- [calm] https://arxiv.org/abs/2505.12969 (search result only)
- [whisper-lang] https://github.com/openai/whisper/blob/main/whisper/tokenizer.py
- [mms] https://dl.fbaipublicfiles.com/mms/misc/language_coverage_mms.html ; licence: https://github.com/facebookresearch/fairseq/tree/main/examples/mms
- [beat] https://github.com/CPJKU/beat_this
- [madmom] https://github.com/CPJKU/madmom
- [allin1] https://github.com/mir-aidj/all-in-one
- [songformer] https://github.com/ASLP-lab/SongFormer
- [saliency] https://arxiv.org/abs/2102.13378 (search result only)

## Could not verify
- The owner's Mac chip and memory, so the model choice is conditional. No local model was run; speed and peak memory on a Mac are unknown.
- Video input for Qwen4 in mlx-vlm, and whether Qwen3-Omni in mlx-vlm reads the sound track inside a video file. Assume it does not; pass a wav.
- Any published score for Claude reading frame strips, or for Gemini 4 on Moment-Video.
- Which Gemini token table is right (70/280/25 or 66/258/32), and how frame tokens behave above 1 fps. Costs may shift; check with a token count.
- Face-landmark, blink and expression accuracy on dark skin in low light. Needs a test on the owner's own shots.
- Twi recognition quality from any tool.
- All thresholds marked [judgement] in section 4. They need calibration against shots the owner has graded.
