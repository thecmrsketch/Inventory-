# Colour theory and professional grading craft

> **Node tree:** the tree in §8 is the reasoning. The one to build and drive is `node-tree.md`; its labels win.

Working knowledge for the colourist agent, and for the creative director who reviews its work.

**Tags.** [verified] = I opened the source and it says this. [reported] = snippet, summary or secondary source. [computed] = I calculated it (Lab D65 → Rec.709 primaries, gamma 2.4, full-range Y′ as %). [judgement] = my synthesis; treat as a starting value and test it on real footage. **Steps and thresholds with no tag are [judgement].** S-numbers refer to the Sources list.

**Units.** "IRE" here means Y′ in % on a Rec.709 gamma 2.4 output. Measure after the output transform, never on log.

---

## 0. Rules that override everything else

1. **Never approve a grade from one frame.** Judge a shot at three or more points (start, best moment, end), in motion, and against the shots either side of it. Kelly grades to the shot's "sweet spot", then plays the scene and watches the cuts [verified S3].
2. **Exposure and contrast, then balance, then saturation.** If the picture is not good after those three, do not go on. Kelly and Mostyn say this independently [verified S1, S5].
3. **Set all three for the most important thing in frame, usually a face.** Then darken what competes with it, rather than lifting the face with a window [verified S1, S4].
4. **When something is wrong, go back and fix the node that caused it.** Do not stack a correction on top [verified S1, S2].
5. **Dark skin is not underexposed light skin.** Do not push it to a number meant for light skin (§4).
6. **Scopes give suspicion; the picture gives the verdict.** They show peak and floor, not the shape of the curve between [verified S3].

---

## 1. How senior colourists work

### The common order

| Stage | What they do | Who |
|---|---|---|
| 0. Look before the grade | Look built from tests, and tried across the full range of scenes, not one shot | Bogdanowicz makes a show LUT per project from hair/makeup tests [verified S7]; Kelly auditions on night, exterior and day interior [verified S3]; Bickel's *Moonlight* look began in pre-production [verified S14] |
| 1. Explore | First pass is "exploring the photography", to find what ties the film together | Bogdanowicz [verified S7] |
| 2. Hero shot per scene | Start on the widest or most varied frame, so later shots contain nothing new | Kelly [verified S3] |
| 3. Balance → scene look → copy to scene → match to hero → trim | Keep these as separate decisions in separate nodes | Volpatto [verified S6] |
| 4. Secondaries, then windows | Only what the primaries could not do | Kelly, Mostyn [verified S1, S5] |

Kelly's test at any moment is: what is the most valuable next change? It also tells you when you are finished [verified S4]. Kelly says look, exposure, contrast ratio and balance are about 90% of a feature grade [verified S3]. **So spend agent time in that proportion.**

### Where the experts disagree, and which rule to use

| Question | Positions | Use this |
|---|---|---|
| Log Offset or linear gain for exposure/balance? | Volpatto works almost entirely with printer lights/Offset in log [verified S6]. Van Hurkman, citing Mike Most, starts with Offset [verified S9]. Kelly: Offset is not photometric; shadows move too much, fogging when raised and clumping when lowered [verified S2] | **Linear gain (balance) and HDR Global (exposure)** for correction, because the fix behaves like a camera change and copies across shots. |
| Print LUT strength? | Volpatto: 100%, but fed the Cineon log/709 it expects [verified S6]. Mostyn: compound node, about half strength [verified S5] | Get the input space right first. Then judge strength on five varied shots. Never use strength to hide a wrong input space. |
| How many nodes? | Bogdanowicz ranges from 1–2 to 50–70 [verified S7]; Kelly warns against trees of about 40 [verified S1] | A fixed tree with empty slots and few *active* nodes. |

### Balancing on the right thing
Volpatto balances on the **subject's skin**, not on a background shadow. With balance and scene nodes right, he says he does not need to key skin [verified S6]. **Needing a skin key in every shot is therefore evidence that the balance is wrong.**

### Testing a move
Go too far, then come back [verified S3]. For an agent: render −, current and + versions of any uncertain move and compare the three as moving clips.

### Fatigue and surround
- Reference room: 10 lux, D65 background at about 10% of reference white, screen 100 cd/m² peak and black below 0.01 cd/m² [verified S20].
- **The agent equivalent** [judgement]: long sessions drift through chained comparison (B matched to A, C to B, D to C). Compare every shot with the **scene hero**, not the previous shot, and finish by comparing scene heroes in one contact sheet.

---

## 2. Perception, and what each effect means at the desk

| Effect | What happens | What to do |
|---|---|---|
| **Adaptation** | Vision discounts the white point it is looking at [reported S21] | After a minute, a cast looks neutral. Toggle before/after constantly [verified S9] and check a known neutral. |
| **Simultaneous contrast** | The same face looks different on different walls. Neutral clouds look yellow against saturated blue [verified S9] | Match the **impression**, not only the numbers. Pushing clouds slightly blue is legitimate (Joe Owens, in S9). |
| **Hunt** | Colourfulness rises with luminance [reported S21] | A darkened shot looks less colourful. Set exposure before saturation. |
| **Stevens; surround (Bartleson–Breneman)** | Apparent contrast rises with luminance, and with a lighter surround [reported S21] | Do not fix contrast on an unknown screen or in a bright room. |
| **Size** | The same object looks more colourful when bigger in frame [verified S9] | The close-up may need slightly less saturation than the wide even if scopes agree. |
| **Bezold–Brücke** | As intensity rises, reds, oranges and greens shift towards yellow; cyans and violets towards blue. As it falls, hue moves towards red or green [reported S22] | A strong exposure change needs a second look at skin hue. |
| **Abney** | Adding white changes perceived hue [reported S21] | Desaturating can change hue. Check skin and sky after any saturation cut. |
| **Memory colour** | 106 observers preferred skin, sky, grass etc. slightly *more vivid* than natural, with hue stable; they were more sensitive to hue than chroma [verified S17] | **You may raise the chroma of sky, grass and skin a little. You may not rotate their hue far.** This is the evidence behind "greens went teal" looking wrong. |

More *different* hues makes an image feel more colourful. If a client asks for "more colour", raise one hue or the separation between hues, not global saturation [verified S9].

---

## 3. Harmony, emotion and choosing which colour wins

### What the evidence supports
- Associations between colour *words* and emotion *words* are broadly shared: 4,598 people, 30 nations, mean similarity r = .88. Nation still predicts differences [verified, abstract, S23].
- Felt arousal rises with **saturation and brightness**, and from blue/green to red. Valence depends on interactions: blue scored highest only when highly saturated (N = 62, plain colour fields) [reported S24].
- Elliot's review calls the field "nascent". It says bold calls for application are premature, and that much of the work is underpowered [verified S25].

### What is nonsense
Charts reading "blue = sad, green = envy, yellow = madness". They ignore saturation, brightness, context and culture. Nothing I opened shows that tinting a film scene a given hue makes viewers feel a given emotion.

### What practice supports
Colour gains meaning **inside the film**, by contrast and repetition. *WALL-E* held the palette to tans and oranges and kept green out until the plant appears; *Moonlight* reserved a hot pink for breaks from reality [both verified S15]. For a wedding film:
- Choose one accent and protect it. Do not spend it early.
- Change the palette when the *story* changes (morning preparation → ceremony → reception), not shot by shot.
- Control emotion with exposure, contrast and saturation first, and hue last [judgement from S24, S25].

### Cultural facts, not mood
- **Akan ritual triad:** red (*kobene*), white (*fufu*), black (*tuntum*). The classes are wide: *kobene* includes pink and orange, *tuntum* includes blue and dark brown [reported S26].
- Red and black are the main mourning colours. White, or white with dark blue/black, marks the funeral of someone who lived a long life [reported S26].
- **Kente:** gold for royalty, wealth and status; green for growth and renewal; white for purification and festive occasions; red for political/spiritual moods and sacrifice; black for maturity [reported S27, which flags its own source as weak].

**Rules** [judgement]:
1. Gold stays gold: not orange, not lime. Green stays green. A look that turns gold thread brown or green thread teal has changed what the cloth *says*.
2. Ask the family or the director what a cloth means.
3. Sample the cloth in the wide and the close-up. It is a better matching reference than skin.

### Choosing which colour wins
1. Name the subject and its colour. List the frame's three largest or most saturated areas. If the most saturated one is not the subject or the chosen accent, it is stealing.
2. Reduce the thief before boosting the subject: lower its saturation, then its brightness, then nudge its hue towards the palette.
3. Use Itten's *contrast of extension*: a small vivid accent can carry a restrained frame [verified S9]. Bogdanowicz does not desaturate globally; he picks specific colours to pull down, and swings stray production colours into the palette [verified S7].
4. Suppress unplanned complementaries, such as an orange ball on a blue wall [verified S9].

**Director-to-colourist format:** "Subject: her face. Accent: gold in the cloth. Suppress: green exit sign, blue plastic chairs. Blacks: neutral, dense. Reference frame: [timecode]."

---

## 4. Skin, especially dark skin

### Exposure

| Source | Number |
|---|---|
| ITU HDR guidance, Fitzpatrick 5–6 (nominal, 1,000-nit display, diffuse white 203 nits) | **10–40 nits**, against 40–85 for type 3–4 and 65–110 for type 1–2. The report says data for types 1, 5 and 6 is limited [verified S19] |
| Same ratios expressed as SDR | Types 5–6 ≈ **29–51 IRE**; upper end of types 1–2 ≈ 77 IRE [computed by simple scaling, not a standard] |
| Van Hurkman's table, as reprinted by Larry Jordan | Black female and male skin 15–35% luma; Caucasian female 50–70%, male 45–65% [reported S10] |
| *Caucasian* skin in graded home-cinema SDR, indoors | Mean 15 nits ≈ **45 IRE**. US/European broadcast 23 nits ≈ 54 IRE. Japanese studio news ≈ 75 IRE [nits/75% verified S19; IRE for the first two computed] |

What follows:
- **The "skin at 70 IRE" rule is a broadcast habit for light skin.** Berkofsky says it is wrong for Black skin: pushing up to 50–70 makes the rest of the image look wrong [verified S11].
- **Working target** [judgement]: key side of a dark-skinned face at **30–45 IRE** in day or normal interiors, **20–32** in night or moody scenes, and speculars at **55–80**. Deep skin sits lower and medium-brown skin higher.
- **Failure lines** [judgement]: a hero face with its key side under about 22 IRE in a normal scene is muddy. Over about 52 it usually looks thin, chalky or sitcom-like.
- **The numbers hide errors on dark skin.** A quarter-stop change moves dark skin (L\*35) by only 2.6 IRE, against 4.4 for light skin (L\*60) [computed]. "Only 5 IRE low" on a dark face is about **half a stop**, so a grade can pass a loose scope check and still look too dark.

### Shape comes from the specular, not the lift
- Berkofsky: keep light off the walls, expose for the face, and *reflect* light off skin. The highlight draws the face [verified S11].
- *Selma* is very dark but keeps skin texture [verified S12]. Bickel's *Moonlight* recipe: dense midtones, blue in the blacks, a clean glint on top [reported].
- **At the desk** [judgement]: aim for a bright, clean specular with a dense midtone below it. If the face is flat, add contrast *within* the face range (about 15–60 IRE) before adding exposure. Keep speculars nearly neutral.
- Expose first, and by enough. Qazi raises HDR exposure (+1¾ stops in one example), but half a stop was enough elsewhere, and too much makes skin "thin" [verified S13; vendor demo].

### Hue
- **Skin-tone line:** real skin of different ethnic groups varies mainly in lightness and yellowness, while redness is fairly steady [verified S16].
- African skin in one lab study sat at a fixed Lab hue of about **53°** at every body location, changing in chroma. Other groups spread over 45–69° [verified S18; only ten African subjects].
- Converted: Lab hue 53° gives a vectorscope angle of **125°**, two degrees off the usual 123° line, and HSV hue about **20°**. Lab 45° → 119° / HSV 15°. Lab 65° → 135° / HSV 27° [computed at L\*40].
- **Tolerance** [judgement]: vectorscope 117–135° is normal in neutral light. Redder than 115° reads magenta or sunburnt. Beyond 138° reads yellow-green and sick.
- **Limits of the line:** it says nothing about brightness or chroma, and does not apply under coloured light. Undertones are real: red-brown, yellow-brown, blue-black, grey-black [reported, Blackwood]. **Do not force everyone onto one angle.**
- Faces are redder than hands and arms in life [verified S16]. Do not "fix" it.

### Saturation and density: why dark skin goes orange
- In that lab study darker African skin was also **less chromatic**; in Caucasian and Oriental groups the relation reversed [verified S18].
- But viewers *prefer* skin more chromatic than life: preferred centres near C\*ab 30–32, hue 48–49°, almost the same for light, medium and dark skin images [verified S28].
- **Rule** [judgement]: C\* **16–28** for dark skin at 25–45 IRE, tending to the low end as it gets darker. Above about 32 it starts to look orange. In HSV, S ≈ 0.42–0.46 is a healthy centre and **above 0.58 is a warning**.
- **The orange mechanism:** contrast added per RGB channel raises saturation; warm balance adds more; a global saturation boost adds more. The cure is in that order: reduce the warm balance, then saturation, then compress skin hue. Do not key the face and pull orange out, which leaves it grey.

### Failure table for dark skin

| Looks | Signature | Usual cause | Fix |
|---|---|---|---|
| **Ashy/grey** | C\* < 12, or HSV S < 0.25 with IRE 25–45 | Exposure too low and then lifted; raised black from the look; over-neutralised balance | Exposure up in linear, put the black floor back, then warmth. Qazi: lifted "silky" blacks steal density from dark skin [verified S13] |
| **Dirty/green** | Shadow side of face shifts beyond 140° | Teal shadow in the look | Limit teal to below skin range, or subtract green there [approach verified S13] |
| **Orange** | S > 0.58, C\* > 32 | See mechanism above | Undo in order |
| **Magenta** | Angle < 115° | Over-corrected green light, or LED spill | Return green; treat spill locally |
| **Muddy** | Key side < 22 IRE, face spans < 12 IRE from shadow to key | Underexposed, no contrast in range | Exposure, then local contrast |
| **Thin/chalky** | > 52 IRE with noise, blacks > 6 IRE | Pushed too far | Come back half a stop; darken surroundings instead |

### Mixed skin in one frame
Lab references were built around white skin; "Shirley" cards became multiracial only in the mid-1990s [reported]. Do not repeat the bias by exposing for the lightest face.
1. Set exposure so the **darkest important face** has shape.
2. Check the lightest face: hold it under about 70 IRE with highlight roll-off, not by lowering the shot.
3. Keep the natural gap. If a couple differ by 20 IRE in neutral light, do not close it to 5.
4. Still in conflict? Use a large, soft window lowering the light side by up to about half a stop.
5. Protect the white dress with roll-off, not by dimming the bride's face.

---

## 5. Diagnosing colour casts

### Which casts stay
| Keep | Correct |
|---|---|
| Golden hour, candle, firelight, dusk blue: the *time* and *place* | Wrong camera white balance: same tint in all tones, whole clip |
| Stage and party colour that viewers can see the source of | Green from fluorescent, tent or foliage on **skin** |
| A cast the director asked for | One camera differing from the other at the same moment |

Test: **can the viewer see or guess the source?** If yes, reduce it at most. If no, remove it. [judgement]

### Finding a neutral
1. Pull three candidates at different brightness: white cloth or paper (60–90 IRE), grey concrete/road/tarmac, black suit or hair.
2. Read the parade. The whitest highlights and darkest blacks are nearly always desaturated, so the tops and bottoms should roughly align [verified S9].
3. **Do not trust one object.** Van Hurkman shows a wall that was never white, with about 30% channel inequality in midtones that should *not* be fully neutralised [verified S9]. White dresses are often ivory.
4. Require two of three to agree on direction. Then correct in linear gain and check skin.
5. The decider is skin plus **colour separation**. Kelly picks the balance giving the widest spread of distinct hues, because separation is easy to reduce later and hard to create [verified S1].
6. Neutralising costs saturation and brightness; put them back [verified S9]. Show neutral first, then audition warmth from there [verified S3]. "Warm" must be a choice, not leftover error.

Sensitivity: at mid-grey, an error of 1% in one channel is ΔE00 ≈ 1.5 (red), 1.6 (blue) or **2.6 (green)** [computed]. Green/magenta errors are the ones viewers catch.

**Where it lives:** all tones equally = white balance, one linear-gain move. Shadows only = black offset, haze or the look. Highlights only = the source or clipping. One area = mixed light, so window or key.

### Mixed light (window daylight and tungsten)
Balance for the light on the **face's key side**. Let the other light stay coloured but reduce its saturation 20–40% [judgement]. Neutralising both kills depth, since warm/cool contrast is what separates planes.

### Green tent or marquee light
1. Linear gain: reduce green until white cloth is within 3% across channels.
2. Watch the faces: stop **before** skin passes 117° towards magenta.
3. Remaining green usually sits in the midtones and under chins. Fix it with a soft hue-versus-hue/saturation move limited to skin luma, not more global magenta.
4. Real foliage goes brown or grey if you overdo it. Restore it with a green-only node.
5. Accept 80%. Van Hurkman notes narrow-spectrum sources such as sodium cannot be fully corrected [verified S9].

### Magenta or blue party light
There may be no red/green information to recover. Do not try to get normal skin.
1. Lower saturation of the clipping channel first (magenta LED clips blue and red). Look for faces with no detail in one channel.
2. Recover *luminance* shape: contrast from the cleanest channel (often green under magenta light).
3. Find any moment with white light on the same face (a phone, a flash, the videographer's light) and use that for the edit's key close-ups. **This is a note to the editor.**
4. Match energy, not hue, from cut to cut. Party light changes by itself.

---

## 6. Sky, white dress, foliage, blacks

I found no published numeric targets for sky or foliage hue. Those rows are [judgement] with [computed] conversions; the grass level is from ITU.

| Object | Target | Wrong when |
|---|---|---|
| **Clear sky** | HSV hue **205–218°**, S 0.25–0.60, 45–75 IRE. Lighter and paler at the horizon | Hue < 200° = cyan/teal; > 228° = purple. Flat top to bottom = pasted |
| **Cloud** | 75–92 IRE, channels within 3%, slight blue allowed | Pink or yellow cloud at midday; grey cloud darker than a sunlit face |
| **White dress, sunlit** | Body 75–88 IRE, folds 55–75, sparkle ≤ 96. Channel spread ≤ 4%; ivory may be warm by ≤ 6% | Over 5% of the dress above 97 IRE with no fold detail; blue-white beside warm skin |
| **White dress, shade/interior** | 55–75 IRE | Forced to 85, taking faces with it |
| **Foliage** | HSV hue **75–105°**, S 0.35–0.55, 25–50 IRE. Mix of yellow- and blue-greens kept | Hue > 125° = teal; S > 0.65 = neon; all leaves one hue |
| **Grass** | About 50 IRE is common in European sport, 42.5–50 in US football [verified S19]. Lower is fine in films | Brighter than faces |
| **Blacks** | Darkest true black 0–4 IRE, channels within 1.5%. Lifted-film look ≤ 6 | > 8 everywhere = fog. > 5% of a day frame at 0 with visible chunks = crushed |

**Clipping is not a sin.** Kelly accepts both ends compressing, so long as it does not *look* clipped [verified S3]. Volpatto keeps about seven stops around 18% grey straight and rolls the toe and shoulder gently [verified S6].

### Recovering highlights
1. Check the *source* first. In raw or log, data may be there and only the transform is clipping it.
2. Reduce in scene-referred space with a highlight-only zone. Never pull down a clipped display-referred white: it becomes flat grey.
3. If it is truly clipped, do not invent detail. Roll it off softly, lower its saturation to near neutral, and let it be bright.
4. Partly clipped sky often shifts to cyan because one channel clips first. Desaturate the top end rather than adding blue.

### Sky work that does not look pasted
1. **Primary first.** Set the face, then see how much sky is left to fix.
2. **Matte:** Luma + Saturation keys are good at isolating skies from other blues [verified S9]. For hazy white West African skies, which have almost no colour, use luma plus a soft gradient window; a hue key will fail [judgement].
3. **Protect** skin, white dress and gold with a subtract matte. A luma key for a white sky always catches the dress.
4. **Limit:** ≤ 1 stop darker and ≤ 12° of hue change. Beyond that the light on the people no longer matches.
5. **Gradient:** strongest at the top, fading to zero at the horizon. Real sky is lightest there.
6. **Match the light:** flat light on faces means the sky stays pale.
7. **Edges:** over-blurring a matte gives a halo or a rim of original colour [verified S9]. Detection is in §10.
8. **Watch it play**, especially through hair, veils, trees and camera moves.
9. **Replacement** is a last resort, and only with the director's agreement.

---

## 7. Contrast, density and film

**Why digital saturation looks cheap.** Ordinary saturation makes vivid colours look brighter. Kelly's HSV method is "filmic subtractive": as a colour gets more saturated, it gets darker [verified S4]. Yedlin shows the other side: normal desaturation of a garish red goes greyish-magenta, while a film-type transform makes it dimmer and slightly yellower without washing it out [verified S29].

**Do this:**
- **Global:** node in HSV with channels 1 and 3 off, so only S moves. Gamma lifts weak colours; gain controls ones already strong [verified S1, S4].
- **Per hue:** ColorSlice density, kept modest. Kelly suggests staying around 1.5 or noise appears [verified S1].
- **Roll saturation off at both ends** (below ~25% and above ~75% luma), but not to zero. Excess *shadow* saturation is what looks bad [verified S9].
- **Contrast pivot at 18% grey**, so contrast does not move exposure [verified S4]. Kelly's 0.391 is for ARRI LogC3. In DaVinci Intermediate, 18% grey is **0.336** [computed].

**Film emulation and print LUTs**
- A print LUT is an output device, not a filter. Feed it the space it was built for (typically Cineon log, Rec.709 primaries [verified S6]), at the end of the chain.
- Its S-curve darkens lower midtones: exactly where dark skin lives. **Set exposure while looking through the look, never before adding it.** Kelly grades under look and output [verified S1].
- Test on: darkest face, white dress in sun, night interior, coloured party light, foliage. If two of five need rescue nodes, change the look and not the shots [judgement].
- **CineDream**: treat it as this look stage. It belongs once, at timeline or group level, before output. Do not also run a print LUT behind it, or two S-curves will crush skin. Confirm the input space it expects (not checked here).

---

## 8. Proposed fixed node tree

**Recommendation: yes, build it once by hand as a saved grade, then only fill it in.** Volpatto's reason for a fixed tree is that he can reopen a shot months later and know why it looks as it does [verified S6]. It also lets a script check and copy known slots.

The tree itself is in `node-tree.md`.

**LUT trap:** most print LUTs already output display Rec.709. Then the LUT *is* the output: either drop T3, or wrap the LUT with transforms in (to its log) and back out (to DWG) so T3 stays last. Never run two output transforms.

One Resolve group gives both pre- and post-clip levels, so "camera" and "scene" compete for it. **Group by scene *and* camera** (e.g. `S03_Z8`), and keep S1 identical across the cameras in a scene [judgement].

**Why this order**
- *BAL before EXP in the chain, but work EXP first.* Balance then acts on true scene-linear data. This is Kelly's structure [verified S1, S4].
- *Parallel, not layer, for secondaries.* Equal weight, and every key reads the same clean image from 03, so later changes do not break them [verified S1]. **Use a layer mixer only when one correction must override another**, such as protecting skin from a strong background change [judgement].
- *Texture in serial, never parallel:* mixing spatial operations causes ringing [verified S1]. NR: spatial, "Better", smallest radius that works, kept away from faces, which turn plastic [verified S1].
- *Nothing before the input transform, nothing after the output* [verified S2]. For a display-referred key, branch a transform and pass only the matte back.

**Against published trees**

| | Kelly [verified S1, S4] | Mostyn, broadcast [verified S5] | Volpatto [verified S6] | Ours |
|---|---|---|---|---|
| Core | Balance → Prime → Sat | Balance+Exposure → Contrast → Sat | Balance → scene look | Balance → Exposure/contrast → Sat |
| Secondaries | Parallel | Parallel, fed from one solid point | Rare | Parallel |
| Windows | Second parallel stack | Parallel, *after* trim | Rare | Second parallel stack |
| Trim | Avoid; revise instead | Fixed slot | After matching | Slot kept, empty by preference |
| Look | Timeline | In the clip tree, before the CST out | Timeline | Timeline |

Inhofer's published 2024 template is larger: 28 nodes, mostly disabled [verified S8]. I follow Kelly most closely, since his tree minimises nodes that fight each other. Empty slots come from Mostyn; scene look as its own stage comes from Volpatto.

**Purchases** [judgement]: nothing I found shows a paid plugin fixing the known failures. They come from exposure order, look strength on dark skin, and single-frame review. If money is spent, a **calibrated reference display (or a probe for the existing one)** comes before any further look tool.

---

## 9. Shot-matching procedure

1. **Hero:** finish the primaries on the widest or most varied shot. Grab a still.
2. **Same setup:** paste. Change only EXP and BAL if light drifted.
3. **Other angles:** paste, then wipe against the hero.
4. Match in this order: **black floor → face level → contrast shape → balance on a shared neutral → skin hue → saturation.**
5. **Matching contrast is by eye.** Scopes align peak and floor but cannot tell crushed from rolled shadows [verified S3].
6. **Allow physics.** Kelly does not expect equal scopes between a shot against a window and one facing away [verified S3]. Tag each pair *same-side* or *reverse* before applying tolerances.
7. **Changing light in a shot:** grade for the middle exposure and let the rest happen [verified S3]. Keyframe only when the change is a camera fault, such as auto-exposure.
8. Play the scene at speed, including once with the sound off. Any cut where you notice *colour* before *content* fails.

### Tolerances
ITU's ΔE ITP is scaled so 1 is a potential just-noticeable difference under critical conditions, and suggests that below 3 may be acceptable for a reference *display* [verified S30]. **No source I opened gives a shot-match tolerance.** These are [judgement], scaled by [computed] sensitivity.

| Measure (same person, same light) | Pass | Look again | Fail |
|---|---|---|---|
| Dark face, key side | ≤ 2 IRE (≈ 0.2 stop) | 2–4 | > 4 |
| Light face, key side | ≤ 3.5 IRE (≈ 0.2 stop) | 3.5–7 | > 7 |
| Skin hue (Lab) | ≤ 4° | 4–8° | > 8° |
| Skin chroma C\* | ≤ 3 | 3–6 | > 6 |
| Skin ΔE00 overall | ≤ 3 | 3–5 | > 5 |
| Shared neutral, channel spread between shots | ≤ 1.5% | 1.5–3% | > 3% |
| Black floor (1st percentile) | ≤ 1.5 IRE | 1.5–3 | > 3 |
| Shared cloth ΔE00 | ≤ 4 | 4–7 | > 7 |
| *Reverse angles:* face level | ≤ 6 IRE | 6–10 | > 10 |

For scale, on dark skin [computed]: 0.1 stop = ΔE00 1.0; 0.25 stop = 2.6; 0.5 stop = 5.5; 5° of hue = 1.7; 6 units of chroma = 3.1.

**How to sample.** Use medians of skin pixels on the key-side cheek or forehead, with speculars and shadow excluded, averaged over at least 5 frames spread through the shot. Forearms are less red than faces [verified S16], so compare like with like. **A failed tolerance means look, not auto-correct.**

---

## 10. QC and the "looks amateur" list

### Before handover
- [ ] Every shot viewed in motion; every key's matte viewed in motion
- [ ] Scene heroes on one contact sheet: does the film look like one film?
- [ ] Darkest face inside §4 limits; dress, sky, foliage inside §6, or the exception written down
- [ ] Input transform correct for **each** camera (wrong log curve = strange contrast plus a hue shift)
- [ ] Exported file, not just the viewer, compared with the timeline: levels (video/full) and gamma tag
- [ ] Watched on a calibrated screen and one phone

### What looks amateur, and how to catch it
Thresholds are [judgement]. They flag shots for viewing; they do not decide. Orange, ashy and magenta skin are in §4; teal greens and clipped dress in §6.

| Fault | Detection |
|---|---|
| Too dark/muddy | Face key side < 22 IRE in a normal scene; frame median < 15 IRE for a day scene |
| Milky blacks | 1st percentile > 8 IRE in every shot, including contrasty ones |
| Coloured blacks/whites | Below 8 or above 85 IRE, channel spread > 4% |
| Halo | New luma step > 3 IRE in a 10–20 px band outside a matte edge |
| Matte chatter | Matte area changes > 3% frame to frame on a steady shot |
| Visible face window | Background beside the head brightens with the face; the glow follows a moving head |
| Pasted sky | No top-to-horizon gradient; sky changed > 1 stop while ground is untouched |
| Scene drift | First and last shot of a scene fail §9 even though every neighbouring pair passes |

### Hand back to the creative director
Per scene: hero still before/after, one sentence of intent, exceptions to targets with reasons, shots needing an editor's replacement, and a **playable clip**, not stills. The director answers four questions: Is the right thing winning? Do people look like themselves? Does it feel like one place and time? Did I notice the grade? Bickel's standard: colour works best on a subconscious level [verified S15].

---

## Sources

Working method
- **S1** Cullen Kelly, "Is your node tree making your grading worse?" youtube.com/watch?v=Q06pk0xRQcQ (transcript)
- **S2** Kelly, "The 4 things even pro colorists get wrong" youtube.com/watch?v=opJ2hvUfpBM (transcript)
- **S3** Kelly, live grade, youtube.com/watch?v=HvEBiR0v5A4 (transcript, most of it)
- **S4** Kelly, system-based grade, youtube.com/watch?v=FB3lXE41R5k (transcript)
- **S5** Mostyn, fixed broadcast node tree, youtube.com/watch?v=kdTMRQP_V7E (transcript)
- **S6** Walter Volpatto Q&A, https://jonnyelwyn.co.uk/film-and-video-editing/cool-videos-films-projects-creative-work/feature-film-colour-grading-with-colorist-walter-volpatto/
- **S7** Jill Bogdanowicz interview, youtube.com/watch?v=EzuCi-ZOyfw (transcript)
- **S8** Pat Inhofer, node tree 2024 (overview only), https://mixinglight.com/color-grading-tutorials/color-grading-101-part-4-pats-davinci-node-tree-2024-edition
- **S9** Alexis Van Hurkman, *Color Correction Handbook*. 2nd ed. sample, ch. 4 "Primary Color Adjustments": https://ptgmedia.pearsoncmg.com/images/9780321929662/samplepages/0321929667.pdf. 1st ed. sample, HSL qualification chapter (keys, halos, sky keys): https://ptgmedia.pearsoncmg.com/images/9780321713117/samplepages/0321713117.pdf

Skin
- **S10** Larry Jordan, https://larryjordan.com/articles/the-secret-to-setting-skin-colors-accurately/
- **S11** Ava Berkofsky in Mic, https://mic.com/articles/184244/keeping-insecure-lit-hbo-cinematographer-ava-berkofsky-on-properly-lighting-black-faces
- **S12** The Stranger on Bradford Young and *Selma*, thestranger.com/film/2015/01/14/21456854/
- **S13** Waqas Qazi, "Why Dark Skin Looks Flat/Ashy", youtube.com/watch?v=uvd2uTwNN-A (transcript; sells a plugin)
- **S14** Post Magazine, *Moonlight*, https://www.postmagazine.com/Publications/Post-Magazine/2017/March-1-2017/Coloring-Best-Picture-winner-i-Moonlight-i-.aspx
- **S15** "How color helps a movie tell its story", https://www.ted.com/ideas/how-color-helps-a-movie-tell-its-story/ (Feinberg, Laxton, Bickel)
- **S16** Xiao et al. 2017, https://eprints.whiterose.ac.uk/id/eprint/100718/7/Xiao_et_al-2017-Skin_Research_and_Technology.pdf (no African group)
- **S17** Cao, Luo et al. 2023, memory colours, https://eprints.whiterose.ac.uk/195219/3/Summer-memory%20colour-1102-Luo%20Luo%5B85%5D.pdf
- **S18** Wang et al. 2015, https://eprints.whiterose.ac.uk/id/eprint/91398/8/wang_xiao_wuerger_cheung_luo_CIC2015_final.pdf
- **S28** Huanzhao Zeng, thesis on preferred skin colours (Tables 4.2.1.3-1 and 4.4.1.3-1), https://etheses.whiterose.ac.uk/2090/1/PreferredSkinColour_HuanzhaoZeng.pdf
- [reported], searches only: Blackwood (Filmmakers Academy), Bickel's recipe, Shirley cards, Peng/Luo and Cao/Luo 2020

Standards and perception
- **S19** ITU-R BT.2408-7, https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-BT.2408-7-2023-PDF-E.pdf (Table 2, §2.2, Annexes 1 and 4)
- **S20** ITU-R BT.2035, https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.2035-0-201307-I!!PDF-E.pdf
- **S21** https://en.wikipedia.org/wiki/Color_appearance_model
- **S22** https://en.wikipedia.org/wiki/Bezold%E2%80%93Br%C3%BCcke_shift
- **S29** Steve Yedlin, https://yedlin.net/NerdyFilmTechStuff/TwoKindsOfSatuartion.html
- **S30** ITU-R BT.2124 (ΔE ITP), https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.2124-0-201901-I!!PDF-E.pdf

Emotion and culture
- **S23** Jonauskaite et al. 2020, https://eprints.whiterose.ac.uk/169496/ (abstract)
- **S24** Wilms & Oberfeld 2018, https://pubmed.ncbi.nlm.nih.gov/28612080/ (search summary)
- **S25** Elliot 2015, https://pmc.ncbi.nlm.nih.gov/articles/PMC4383146/
- **S26** Akan colour classes and funeral cloth: search summaries including d.lib.msu.edu/asrv/210 and ghanaweb.com
- **S27** https://en.wikipedia.org/wiki/Kente_cloth

## Could not verify

- **Van Hurkman's chapters on skin, skies and foliage, and on shot matching.** Not in the samples. His skin table is second-hand, and the percent scale is not defined there. **Buying this book is the cheapest way to close the biggest gaps here.**
- **Hullfish, *Art and Technique of Digital Color Correction*:** publisher preview blocked. Nothing here relies on it.
- **Stefan Sonnenfeld:** only general interviews found, nothing usable on method.
- **Volpatto's node-tree video and Inhofer's node-by-node list:** paywalled.
- **Skin data for Fitzpatrick 5–6 is thin everywhere.** ITU says so, the Lab study had ten African subjects, and I found no West African grading dataset. Build your own from approved shots.
- **James Laxton's long interview** (blocked), Bradford Young's own words on underexposure, and Lorna Roth's original Shirley research: not opened.
- **Sky, foliage, dress and shot-match numbers:** no published source found. All judgement.
- **Green tent, party light and hazy-sky procedures:** synthesis, untested on your footage.
- **Akan/kente meanings:** museum pages would not load; nothing found on wedding colours. Check with people who know.
- **CineDream's expected input space**, and which node operations Resolve's scripting API can reach: not checked here.
