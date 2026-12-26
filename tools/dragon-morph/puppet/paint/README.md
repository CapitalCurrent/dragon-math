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
