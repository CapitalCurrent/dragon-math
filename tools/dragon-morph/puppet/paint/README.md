# Step 2 for the five other dragons (12/25/2026)

The batch versions of PUPPET-PROCESS.md step 2, written for the round-2 picks. Run them with the studio python
(`F:\Software Builds\ComfyUI_Windows_portable\python_standalone\python.exe`); ComfyUI must be up for the paint steps.
Work goes to `work/<dragon>-puppet/ages/a1..a4/`.

- `cut_babies.py [dragon …]` / `cut_ages.py [dragon …]`: SAM cut of each age from the picked sheet (tap points
  inside). The Storm baby's cut is mirrored (it faced the other way); never mirror a whole sheet.
- `paint_babies.sh <step …>` / `paint_ages.sh` (`DRAGONS=… AGES=…`): upscale onto an SDXL canvas, then 4
  pose-locked repaints, seeds 501-504, in `redo/`.
- `repaint_soft.sh` (`DRAGONS=… AGES=…`): 12/25, every age painted again from the soft-edge stencil (same canvases,
  prompts and seeds); the old stencil + paintings go to each age's `_hard_edge/` first (the baby rigs were set aside by hand).
- `strip.py <dragon> <age>`: the source and its 4 candidates side by side (`work/looks/_strip_*`), to count legs and wings.
- `nobg.py dragon:age:seed …`: the pick goes to `rig/pic.png` + `rig/pic_nobg.png` (BiRefNet, CPU).
- `parts.py [dragon …]`: wing, wing2 and horn masks on the baby (`rig/*_mask.png`) + a check view.
- `painted_sheet.py <dragon> a1:seed a2:seed a3:seed a4:seed`: puts the picked paintings back where each age stood
  on the sheet (`work/looks/<dragon>/painted.png`), for the approval page.

## The clean-up of 12/25 (Ryan: "no bad cuts, make them all smooth and precise")

Order: `sheet_own.py` -> `repaint_soft.sh` (stencils from `upscale.py`, then paint) -> `storm_farwing.py`, `wing_tips.py`
-> `nobg.py` -> `audit_cuts.py` -> `parts.py` -> `painted_sheet.py`.
Final picks: ember 504 502 503 502 · stone 502 **931 933** 504 (`stone_farwing.py`: the far wing Iona + Ryan missed) · glimmer 502 501 **922** 502 · storm 502 502 **924 911** ·
shadow 502 x4. Inpaints: `cc-gen --tier daily --init init.png --mask mask.png`, seeds 911-914 at denoise 0.6 (Storm's far
wing), 921-924 at 0.55 (the teens' wing tips). `KEEP_RAW=1 nobg.py …` re-cleans without BiRefNet.
Set aside per age: `_hard_edge/` (first paintings), `_soft_edge/` (second), `sheet_cut_sam.png` (the tap cut).
