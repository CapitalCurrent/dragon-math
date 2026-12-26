# The dragon puppet: how Frost Wing was made, and how to repeat it

> **⛔ DO NOT START another dragon on your own** (Ember was started on Ryan's word, 12/25). Ryan ruled this on 12/20/2026: the other five dragons
> (Ember, Stone Tail, Shadow, Glimmer, Storm) are done ONLY when he says there is spare allowance to burn.
> This page is the recipe for that day. It is not a to-do list.

Frost Wing shipped in v2.10.0 as a **puppet**: four paintings (one per age), each cut into parts that code
moves. Ryan's verdict on it: *"so much better than anything we have done so far"*. He named the parts
that worked: the happy wing shakes, the number getting eaten, and standing ON the cave floor ("our previous
attempts looked like things were just floating randomly"). Keep all three for every dragon.

## START HERE: the best process (after two dragons, 12/26)

**State:** Frost Wing and Ember Drake are puppets. Stone, Glimmer, Shadow and Storm have approved looks, and all four ages
of each are painted, cut and checked (`work/<dragon>-puppet/ages/aN/rig/pic_nobg.png`, seeds in `puppet/looks/picks7.json`
and the memory file). The next dragon starts at step 3 below. Order so far: whichever Ryan names.

1. **Ask Ryan which dragon**, and wait for his word (he saves the allowance for the work app).
2. **Put three pictures side by side before any work:** the approved sheet, the egg on the live egg screen, and her cave.
   Read what `CHECKPOINT.md` and the memory file say about that dragon. Everything must match these three.
3. **Rig all four ages:** closed eyes, part outlines, `rig_age.py`, `pose_check.py` (steps 3-4 below).
4. **Egg, then pool:** her live egg, with every foot meeting its own reflection (step 5; Ember 4 and 6).
5. **Growth table, then five powers** that each do something different, each leaving something behind in the cave.
6. **Into the real game on a branch (a worktree) FIRST, then the review page.** The page hides what only the game shows.
7. **Walk it in Chrome** (what this family uses): `puppet/walk/round_walk.js` on 8 sizes and `powers_walk.js`, on the
   production build. Safari's engine: one phone round, as a compatibility and speed check.
8. **One page, one approval, one deploy paste.** Merge into main only after the walk passes.

### Mistakes we made, and the rule from each

| What went wrong | The rule |
|---|---|
| Ember was built from an old red egg; Iona's pick was the spiral one, live since September. Claude even told Ryan it was her egg. | Look at the live egg screen first. Never say "her egg" from a file name. |
| The tap cuts sliced off spikes, toes, a tail tip and a whole wing. Nobody saw it for four rounds. | `sheet_own.py` + `audit_cuts.py`, and look at each cut next to the ORIGINAL sheet. |
| Claude said the spikes were fixed when they were not. | Say "fixed" only after comparing with the original, zoomed 3x on a dark background. |
| Rough outlines: the upscaler put teeth on hard edges and the repaint traced them. | Scale colour and outline apart (`upscale.py` does). |
| Hand-pasted a missing wing, wrong way round, twice. | Never paste a part. The engine paints it, or the sheet is redrawn. |
| Sheets with one wing, or wings that vanished at the next age. | Count legs AND wings at every age before Ryan or Iona sees a sheet. |
| "A tongue of fire" painted faces; "campfire" painted logs. | Draw the rough shape, let the engine paint over it. |
| The egg, nest and feet seemed to float. | Contact shadow + reflection flipped about where EACH foot touches + a wet line. |
| Old Ember's painted powers would have switched on for new Ember and stuck the round. Only the real game showed it. | Play a full round in the real game before asking for approval. |
| The power's name ran off the phone's right edge (Frost too). | Look at phone pictures of every power, not only the error list. framer-motion replaces a plain `transform`; centre with `x: '-50%'`. |
| All powers looked alike. | Write one line per power, "what it does, what it leaves behind", before coding. |
| Long tests in Safari's engine while the family has no Apple device. | Chrome first; Safari short. |
| Review pages lost their picks on going back. | One live listener on the page's saved answers. |
| Many review rounds because pages went out before our own check. | Our own check against the original first; one page per question. |

## Why a puppet, not AI frames (the Ember lesson)

Ember (v2.8, `CHECKPOINT.md`) used one AI painting per answer, LTX video clips and AI-painted mouths. Every
one of those can invent things, such as ghost heads, doubled wings, drifting idles and legs that move.
The puppet invents nothing at play time:

- **4 paintings, 1 per age**, all from ONE design sheet that Iona picked.
- **The parts are full-canvas cuts**, so at rest they add back up to the painting exactly.
- **Growing between ages is part-by-part.** Each answer makes the wings longer, the head relatively smaller,
  and the tail and antlers longer. A same-shape `_deep` twin of each part fades in for a deeper colour.
  Nothing ever blends two paintings, so nothing can double.
- **Each age change is a themed swirl** (frost for Frost Wing) that hides the swap. The swap does not
  change her size.
- **The egg Iona picked hatches unchanged.** It cracks along its own pattern, and the shell shatters into
  real pieces of that picture.
- **All effects are drawn by code**, anchored to the jaw, feet or puddle.

## Iona's rules (she checks these; a 7-year-old who loves dragons notices everything)

1. **Count the legs.** Every age stands on **2 hind legs, with the front legs held up like arms**. Then
   check the wings on the shoulders, the antlers (for Frost) and the curled tail. Most AI sheets got the
   number or place of the legs wrong; the sheet she picked did not. Check every new picture against her
   sheet **before anyone sees it**.
2. **Never "fix" the anatomy of the sheet she picked.** Claude once called F "6 limbs" and Ryan corrected it.
3. **The puppet never redraws legs.** The legs are part of the `base` cut and never move.
4. **She never shrinks.** Her height and face only hold or grow from one answer to the next, across the
   swirls too. Round 1 shrank the face at a swirl, and Ryan caught it from two screenshots.
5. **Keep her egg.** She picks it on the egg screen, and that exact picture is the egg that hatches.

## The steps (with Frost Wing's exact values)

Every Python tool runs on the studio's python:
`P="/f/Software Builds/ComfyUI_Windows_portable/python_standalone/python.exe"`. Run each one from
`tools/dragon-morph`. Work files go under `work/<dragon>-puppet/` (gitignored). Only the tools under
`puppet/` are committed. Start the studio first (`Start-ComfyUI.bat`, :8188).

### 0. Ask Ryan first
Ask for the go-ahead, and get **one approval per step**. Each step ends on a page that Ryan and Iona look at:

| Step | What happens | Who decides |
|---|---|---|
| 1 | Looks sheet, picked by Iona | Iona taps a pick |
| 2 | Proof: one age plus the egg breaking | Ryan says "yes" |
| 3 | The full round, every age | Ryan and Iona give a verdict |
| 4 | Into the game, as a new minor version | Ryan says "put it in" |

### 1. The looks sheet (≈ 1 session)
- **The prompt.** Z-Image Turbo can draw "a character design sheet of ONE dragon at four ages in a row" on
  the first try, about 20 s each. SDXL cannot do that layout.
  ```
  cc-gen.py --tier zimage --size 1536x640 --seed 101 --count 3 --out "$OUT" --label v3 --sheet --prompt "$CORE $LOOK. $STYLE"
  ```
  - `CORE` = "character design sheet of ONE <kind> dragon at four ages standing in a row from left to
    right on the same ground line, each clearly bigger and older than the last: a tiny newborn baby
    hatchling with an oversized round head, huge eyes, stubby little legs, tiny wing nubs …; a chubby
    young dragon …; a lean teenage dragon …; a large adult …. All four are clearly the same dragon with the
    same colours and markings. Side view, …"
  - `LOOK` = colours and markings taken from **her egg**.
  - `STYLE` = "Painterly children's storybook fantasy game art, soft brushwork, plain white background, no
    text, no letters."
- **Frost's pick** was F "Pale Ice": `sheets/v3_102.png`, seed 102, with the LOOK "icy blue and silver
  scales, glass-like translucent ice crystal wings veined with white frost ferns, snowflake markings on the
  shoulders, silver branching antlers like frosted twigs".
- **Traps:**
  - Name the colour of every horn or antler ("silver-white ice antlers"). Without it you get brown deer
    antlers.
  - About 1 seed in 3 draws only 3 dragons. Reject those.
  - The sheets face **LEFT**. Don't mirror a whole sheet for the picker: that puts the grown-up on the left.
  - **An orange dragon with a flame on its tail tip looks like a famous game's fire lizard.** The first two
    Ember looks did. Ember now follows its egg (black lava rock with glowing cracks) and the prompt has
    "flame on the tail, fire on the tail tip, … pokemon" in the negative.
  - Z-Image ignores "feathered wings": Glimmer still got bat wings. Only the tail tuft turned to feathers.
  - Other rejects to look for: a baby facing the other way, a ball-shaped baby head, little antennae on the
    baby, a teen and adult the same size, a teen with no wings when the kid has them, an extra wing.
- **The picker page** is a private artifact with 6 looks. Iona's tap saves to db doc `picks/<dragon>-look`.
  The page builder is `work/frost-puppet/page/build_page.py`.
- **The other five dragons (12/25, Ryan's go for step 1 only):** `puppet/looks/make_sheets.sh` holds every
  prompt and seed. The pose is written out: "standing upright on two strong hind legs with the two front legs
  held up in front of the chest like little arms". 60 sheets were made and 26 passed the checks. The page
  "Pick the dragons for the other eggs" (https://claude.ai/artifact/NLLEcT11cVtqHkiimSZ8Tn, slug
  `acc2e5b4-1f5b-46a7-8506-60d8db0036dd`) saves `picks/<id>-look` for ember, stone, shadow, glimmer and
  storm. To rebuild it, copy `puppet/looks/build_page.py`, `template.html` and `picks.json` into
  `work/looks/page/` and run it there. It writes next to itself.
- **Round 2 (12/25): WINGS AT EVERY AGE.** Iona's picks were ember F, stone A, shadow E, glimmer A and storm D,
  but Ryan and Iona then asked that every dragon has wings at every age, two of them showing: in the picks the
  babies (and the stone and storm kids) had none, and the side view hid the far wing. The baby's "tiny wing
  nubs" in `core` gets dropped by Z-Image. `core2` asks for "two small wings" on the baby and adds "Every one
  of the four dragons has TWO wings, even the tiny baby: the near wing and the far wing both raised up behind
  its back in a V shape"; the negative adds "wingless, no wings, one wing, single wing, missing wing". With it,
  28 of 40 sheets had wings at all four ages, fewer showed two at every age (`make_sheets.sh round2`, labels
  w/x, seeds 701-708); 19 went on the page. It also turns
  some babies to face you with both wings spread. The Shadow Fang baby asks for "two short smooth stubby
  rounded horn nubs" (Iona: less lumpy, more stubby). Check every age for wings, not only the grown-up.
- **The round-2 page** = the same artifact, built from `puppet/looks/picks2.json` (key `look2`): each egg shows
  the first pick, what changed, the new looks, and a notes box (Approve / Needs changes + a note) under each
  egg that saves `review/<id>-look2` = {verdict, note, at}. Picks save `picks/<id>-look2`. The page reads both
  with one live `onSnapshot` each (the one-off reads of round 1 showed nothing when Ryan went back).
- **Never hand-add a missing part. Redraw the sheet instead (Ryan, 12/25).** Iona picked Shadow C (`w_702`),
  whose baby showed one wing. A copy of that wing pasted on by code looked wrong twice: first stacked at the
  same angle as a fan, then turned. Ryan: *"just get the engine to remake this dragon and get our
  approval."* So `make_sheets.sh shadow3` redraws C's look with "The tiny baby clearly shows BOTH of its small
  bat wings" (labels y/z, seeds 801-808), and the page asks again (key `look3`). **A mirror flip is fine.** It
  invents nothing, so the Storm baby, which faced the other way, is flipped (cut only, never the sheet). Check
  the flipped cut for anything SAM left out: its glowing arrow tail tip was missing, and was added back by
  colour (yellow pixels near the tail).

### 2. Paint each age big, in the same pose (≈ ½ session per age)
1. **Cut the age from the sheet**, using SAM 2.1 tap points (CPU, ~5 s):
   `puppet/samcut.py <sheet> <dir> <name> "x,y x,y …" "not-x,y …"`
   **Then run `paint/sheet_own.py`: the tap cut alone is NOT good enough.** On 12/25 it had silently cut off back
   spikes, toes, a tail tip and Ember's whole second wing, and nobody saw it for four rounds. sheet_own keeps every
   painted pixel of the ORIGINAL sheet and uses the tap cuts only to say which dragon owns it. Look at
   `looks/_own_<dragon>.png` (one colour per age, red = nobody's) next to the sheet before painting.
   A part that a neighbour hides on the sheet: the engine paints it (rough guide + inpaint mask, `storm_farwing.py`,
   `wing_tips.py`), never a paste.
2. **Upscale it 4×** onto a white SDXL canvas: `puppet/upscale.py <cut> <dir> <name> 960x1088`. Frost used
   960x1088 for the baby, 1088x1088 for the teen and 1152x1152 for the grown-up.
   The colour and the outline are scaled up **apart** (12/25): the upscaler draws little teeth on any hard edge and
   the repaint traces them, so it gets the dragon with its colours bled outward, and the outline is one smooth curve.
3. **Repaint it with the pose lock.** The control keeps every leg where her sheet has it:
   ```
   cc-gen.py --tier daily --seed 501 --count 4 --init a1_white.png --denoise 0.42 \
     --control a1_white.png --control-strength 0.65 --control-end 0.85 --ref a1_crop_white.png --ref-weight 0.5 \
     --neg "extra legs, extra limbs, five legs, six legs, extra arms, extra wings, extra tail, two heads, blurry, low quality, text, watermark, background scenery" \
     --prompt "a cute baby ice dragon hatchling standing up on its two hind legs with its two front legs held up like arms, … highly detailed painterly children's storybook fantasy game art, clean plain white background"
   ```
   Frost's chosen seeds were: baby 502 · young 302 · teen 602 · grown-up 701.
4. **Count the legs** on all 4 candidates, then pick one.
5. **Remove the background** with BiRefNet: `cc.remove_bg(pic, "birefnet-general")` from cc-gen. This
   gives `rig/pic_nobg.png`. For the batch use `paint/nobg.py`: it also smooths the outline, takes out trapped white
   paper and swaps the white in the rim for the dragon's own colour (a pale line shows on the game's dark sky).
   Then **`paint/audit_cuts.py`** (holes, specks, parts lost against the sheet, roughness, pale rim) and LOOK at each
   cut on the dark sky, zoomed 3x: chin, fingers, wing tips, spikes.
6. **Cut the part masks** with samcut: the near wing (include its arm bone), and the antlers or horns.

### 3. The closed eye for the blink (≈ ½ session for all ages)
SDXL inpaint on its own **keeps the eye open**. So paint a rough closed eye first, then let SDXL turn it
into painted skin:
```
puppet/closed_eye.py <pic> <dir> "cx,cy,rx,ry"                      # writes eye_crop / eye_mask / eye_rough
cc-gen.py --tier daily --seed 811 --count 4 --init eye_rough.png --mask eye_mask.png --denoise 0.55 \
  --neg "open eye, pupil, iris, eyeball, white of the eye, extra eye, text, watermark" \
  --prompt "close-up of a cute baby ice dragon face, sleeping with its eyes closed, closed eyelid with a curved dark eyelash line, …"
```
Frost's chosen eyes were 812 / 413 / 824 / 833.

### 4. Rig each age (≈ 1 session for all ages; this is the hand-measured part)
1. **Measure the cut lines** on a gridded zoom: `puppet/gridview.py <pic> <out> x0 y0 x1 y1 3 10`.
2. **Write `puppet/ages/aN.json`.** Copy the format from `puppet/ages/a1.json`. It holds the picture,
   the wing mask and wing root, the antler mask, `head_poly`, `neck`, `tail_poly`/`tail_cut`, `mouth`,
   `jaw_rest`, `mouth_fill`, `eyes`, `fangs`, `marks` (mouth/snout/eye) and `feet_x`.
3. **Cut the parts:** `puppet/rig_age.py puppet/ages/aN.json`. This writes the farwing / wing / base /
   tail / head / jaw / eye_shut / antler webps, a `_deep` twin of each, and `rig.json`.
4. **Check the parts by eye:**
   - The rest picture must add back up to the painting (`_rest_diff.png`) with 0 alpha holes.
   - `puppet/pose_check.py <rig_dir> <out.png>` draws the extreme poses. Look for gaps, ghosts and seams.
5. **Make the glow twins** for the swirl: `puppet/part_glows.py <rig_dir> …` (one white glow per part).

### 5. The egg (≈ ½ session)
1. **Get her egg as a PNG**, unchanged: `src/assets/art/egg-<dragon>.webp` → `egg.png`.
2. **Separate the shell from its base** (the snow pile, for Frost) with samcut.
3. **Fill the part of the pile that the egg hid** with a masked SDXL repaint (Frost used seed 501, denoise 0.8).
4. **Break it:** `puppet/egg_break.py <egg_dir> <out_dir>`. This makes 16 pieces with a geodesic Voronoi
   that follows the egg's own pattern lines, plus 3 crack/glow overlays.

### 6. The growth plan (≈ ½ session)
`puppet/growth/seam_fit.py` → `grow_plan.py` → `render_compare.py`, which draws them all on one floor at one
scale. The plan is one row per answer: `[size, ws, hs, ts, as, sx, sy, tint]`.

**The rules it holds:**
- She hatches at 80 % (she must fit inside her egg).
- The eye height grows about 7.5 % every answer.
- The face never shrinks.
- Wings, tail and antlers follow smooth curves through each painting's own look at mid-age.
- The baby and young bodies stretch taller and slimmer, up to sy 1.13 / sx 0.93.
- The tint (the `_deep` mix) builds across the whole round, from 0 to 0.85.
- Inside a swirl the old age grows to the new answer before the swap, so the swap is size-neutral.

Frost's ages were: baby 3–5 · young 6–10 · teen 11–16 · grown-up 17–20, with swirls at 6 / 11 / 17.

The plan feeds the `GROW` table in the page.

⚠ `seam_fit.py` has Frost's `ROOT` path and per-age sizes hard-coded. Make them arguments the first time
another dragon uses it.

### 7. The review page (≈ 1 session)
Copy `puppet/round2.html` and swap in the new rig. It is the whole round in the cave: a floor puddle with
ripples and drops, dust puffs, contact and cast shadows (the light comes from the cave mouth, so shadows
fall left), and a puddle reflection.

**Standing in the water (Ryan 12/24, v2.10.1: "the egg and nest look like they're floating above the puddle"):**
- **Trace the puddle from the painting.** The first outline was eyeballed and was off by up to 150 px, so the
  reflection showed on dry rock and splashes landed on stone. Brighten a crop, draw the outline over it, and
  check it by eye. The engine's `PUDDLE` (the clip for the reflection) and `WET` (where the water crosses
  the floor line) come from that trace.
- **A dark shadow reaching out in front of the feet reads as floating.** Keep contact shadows on the floor
  line, weaker in water, and draw the reflection over them: in water, the reflection meets the feet.
- **Things standing in water get a water line:** `puppet/water_line.py public/<dragon>` tints the lowest
  ~5 cave px of the nest and her toes, and adds a thin glint at the water level. It writes
  `egg/pile_wet.webp` and `aN/feet_wet.webp`, plus their boxes in `egg.json` and `rig.json`. Re-run it
  after any re-rig, because `rig_age.py` rewrites `rig.json` without the box.
- **A thing resting on water meets its own reflection where it touches** (Ryan 12/25: "there should be no gap
  between the bottom of the rock nest and the reflection"). Flipping the whole nest about the floor line left a
  gap of twice each column's height above the floor, because the nest's ring sits further back at its sides.
  `water_line.py` also bakes `egg/pile_front_r.webp`: the front stones flipped about their own contact curve
  (each column's lowest pixel, smoothed). The back stones and the shell flip live about `egg.json`
  `reflect.back_line`, where the middle of the nest sits on the water. The shell's reflection hides when the egg
  breaks; before 12/25 it stayed, so the water showed a whole egg. A raised tail or toe SHOULD show a gap.
- **Water fades at its edge:** `puppet/puddle_mask.py` bakes `puddle_mask.webp` from `PUDDLE`. It is a luminance
  mask that softens the edge and fades toward the viewer, and the engine's `PUDDLE_BOX` must match its printed box
  (a test checks this). On webkit it costs no more than the hard clip did.

Make it a **private artifact**. The verdict goes to db doc `verdicts/<dragon>-…`, although Ryan usually
answers in chat.

**Checks:**
- chromium 1280 and webkit 390
- a full auto round ends at n = 20
- no console errors
- fast presses and reset both work
- fps

### 8. Into the game (≈ 1 session, once the engine is general; see below)
1. Copy the round's `a1–a4` and `egg` folders into `public/<dragon>/`. Not the cave: the game already
   bundles `src/assets/art/cave-bg.webp`, which is the same file.
2. Paste the `GROW` table into the engine.
3. **Tests:** `src/puppet/*.test.js`. They cover the age mapping, a row for every answer, the eye climbing
   3–13 % per answer, a swirl changing her size by less than 6 %, the end being more than 3× the hatch,
   the tint never dropping, and the camera.
4. **Walk a full round on 8 screen sizes** in chromium on the production build, plus one webkit phone round:
   `puppet/walk/round_walk.js` and `powers_walk.js` (usage at the top of each).
5. Bump the minor version, commit with explicit paths, and give Ryan his deploy paste.

## The game engine: layout and speed notes

The engine is general since v2.12.0 (see "Ember Drake" below). A new dragon = one new file `src/puppet/<dragon>.js`, one line in
`PUPPETS` (`src/components/PuppetScene.js`), her cave picture, and `public/<dragon>/`.

**Layout notes that were hard-won (keep them):**
- **Camera.** `WORLD` = cave px {x0 236, y0 132, x1 904, y1 800}.
  - Wide screens use COVER: the same framing as the other dragons, slid so WORLD stays inside the stage.
  - Phones and iPads held upright use FIT: zoomed so WORLD fits, with her feet on the stage's bottom edge
    and the painting's edges fading into #04070d.
- **The phone stage was too small at first.** The puppet layout won back ~70 px:
  - a compact question box (136 px)
  - the "Try again" line moved above the number pad
  - a fixed 74 px non-wrapping skill row, which also stops a layout jump when a skill unlocks
  - the stage top tucked 16 px above the bottom of the progress bar
- **`minHeight: 0` applies only to the puppet.** Applying it to every dragon moved Ember's phone layout by
  44 px.
- **Performance.** Never use an SVG `<use>` of her live group, because WebKit rebuilds it every frame and
  fps halves. The reflection is a few mirrored images instead.
  - Frost on WebKit: dpr 2 ≈ 34–42 fps, dpr 3 ≈ 18–25 fps.
  - Live Ember on the same harness: 24 and 11 fps.
- **The walk script.** Click the popup with `timeout: 500`, because the popup closes itself. A 30 s
  default wait stalls the walk.

## Ember Drake: the second puppet (12/25), and what is general now

Ryan: "Stone approved, start with Ember". Built on the branch `ember-puppet`, merged into main
as v2.12.0 on 12/26. What each step used, in order:

1. **Closed eyes on dark skin:** `closed_eye_dark.py` (lid from her own skin), then cc-gen at denoise 0.38, seed 821. The
   plain `closed_eye.py` left pale smudges. The far eye gets a lid but no lash (it read as a stray "v").
2. **Part outlines, older ages:** `paint/parts.py ember:a2 ember:a3 ember:a4`.
3. **Rig:** `ages/ember/aN.json` + `rig_age.py`. New keys: `theme` (deeper twin, glow, mouth), `far_wing_mask`, `far_head` (the
   far wing runs on behind her chin), `root_below` (no hidden root to swing out on a high flap). Check with
   `JAW=-13 FAR=14 pose_check.py`: the far wing turns the OTHER way when both wings show.
4. **HER EGG: the one on the egg screen, checked first.** The live egg of a dragon is `morphSetFor(dragon).eggPortrait`, and only
   if there is none `EGG_ART` (`egg-<dragon>.webp`). Ember was first built from the old red `egg-ember.webp`; Iona's pick is the
   spiral egg on its claw stand (9/6, CHECKPOINT.md). Put the tile and the cave egg side by side before going on.
   - An egg on its own stand: `egg_stand.py eggs/ember.json` (egg cut from the stand along its own edge; cracks only in the
     black; the stand's feet bake their own reflection; the stand goes with the shell at the hatch: a claw left beside the
     baby reads as a fifth leg).
   - An egg with no base: `nest_init.py` -> cc-gen inpaint (nest 1202, empty nest 1304) -> `egg_make.py`.
5. **Growth:** `DRAGON=ember growth/grow_plan.py`.
6. **Her cave had no puddle:** a pool was inpainted (water 1001) -> `cave-ember-pool.webp`, traced into `PUDDLE`.
7. **Fire:** `fire_init.py` shapes -> cc-gen denoise 0.58. In words alone "a tongue of fire" gave FACES, "campfire" gave logs.
   `lava_bake.js` bakes the cracks (seven wide strokes drawn every frame are too slow on Safari).
8. **Into the game folder:** `publish_rig.py ember <game dir> 790 848`. It also bakes the water lines and `base_r` / `tail_r`:
   her reflection flipped about where EACH foot and the tail touch, so the far foot shows no gap.
   **Real game check:** `morphSet` must be null for a puppet in GameScreen, or an old dragon's painted powers switch on and stick.
9. **Review page:** `round_page.py` packs one playable page (engine + every picture in `pack.js`, 3 files).

**The engine is general now**: `dragonPuppet.js` moves any dragon; `frost.js` / `ember.js` hold what is hers
(sizes, GROW, pool, camera WORLD, colours, powers); `PuppetScene.js` has the list `PUPPETS`. The tests run for every dragon.
Frost was checked pixel for pixel against v2.11.0 with a fixed clock and random numbers: 14 of 14 the same. Repeat that
check whenever the engine changes. Phone size on WebKit: Ember 66 -> 39 fps, Frost 64 -> 25 on the same machine.

## Per-dragon starting point

| Dragon | Egg (keep it) | Stages in `dragons.js` | What exists | Notes |
|---|---|---|---|---|
| Ember Drake (DONE, v2.12.0) | the spiral egg on its claw stand (`scaleegg2_daily_42`), NOT `egg-ember.webp` | Spark Hatchling → Flame Whelp → Fire Drake → Inferno Dragon | Puppet, `public/ember/` | Look approved 12/25, whole round approved 12/26. |
| Stone Tail | `egg-stone.webp` (mossy) | Sprout Hatchling → Boulder Whelp → Mountain Drake → Titan Dragon | Old sprite art only | Moss and plants on the back are part of the look. |
| Shadow Fang | `egg-shadow.webp` (dark) | Shade Hatchling → Night Whelp → Phantom Drake → Void Dragon | Old sprite art only | A dark dragon on a dark cave: check that it stands out; purple lightning is its theme. |
| Glimmer Wing | `egg-glimmer.webp` (golden) | Sparkle Hatchling → Radiant Whelp → Solar Drake → Celestial Dragon | Old sprite art only | A light dragon: its swirl could be a burst of light. |
| Storm Rider | `egg-storm.webp` (thunder) | Breeze Hatchling → Gale Whelp → Tempest Drake → Hurricane Dragon | Old sprite art only | Wind and rain: its swirl could be a gust. |

Whatever the dragon's own anatomy is, the 2-hind-legs, arms-up body plan is what Iona approved. Keep it
unless she picks otherwise on the looks sheet.

## Effort (rough, from Frost Wing)

Frost took about 6 long sessions. That included building every tool, fixing studio bugs and a second
growth round.

Ember took about 1½ sessions from approved, clean cuts to the finished game version, with the engine made general on the
way. The other four already have those cuts, so plan **about 1–2 sessions each**. Waits for picks come on top.

## Where everything is
- **Tools (committed):** `tools/dragon-morph/puppet/` — samcut, upscale, rig_kid (step 2), rig_age,
  ages/*.json, closed_eye, gridview, pose_check, part_glows, egg_break, growth/, preview.html,
  round.html, round2.html.
- **Frost work files (gitignored, local only):** `tools/dragon-morph/work/frost-puppet/` — sheets, ref,
  whelp, ages, egg, round, round2, growth, page.
- **Game:** `public/frost/` · `src/puppet/` · `src/components/PuppetScene.js`.
- **Studio:** `F:\Software Builds\ComfyUI_Windows_portable\cc-gen.py`. Read `README-CapitalCurrent.md`
  for the flags: --ref / --init / --mask / --control / --count / --out / --sheet, and the zimage tier.
  Use only commercial-safe tiers: `zimage` and `daily` are fine; `personal` is not.
