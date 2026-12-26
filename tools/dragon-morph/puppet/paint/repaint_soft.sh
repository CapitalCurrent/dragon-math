#!/bin/bash
# 12/25: repaint every age from the soft-edge stencil (upscale.py now keeps the sheet's own edge; Ryan saw rough
# back spikes + leg outlines on the Shadow grown-up). Same canvases, prompts and seeds; the old work is set aside
# in each age's _hard_edge/. Shadow first (it waits for approval). Babies' rigs (nobg + parts) are redone after.
cd "/f/Software Builds/math-facts/tools/dragon-morph/work" || exit 1
PY="/f/Software Builds/ComfyUI_Windows_portable/python_standalone/python.exe"
P=../puppet/paint
keep() {  # set the age's current stencil + paintings aside once
  local A=$1-puppet/ages/$2
  [ -d "$A/_hard_edge" ] && return
  mkdir -p "$A/_hard_edge" && cp -p "$A"/$2_white.png "$A"/$2_crop_white.png "$A"/$2_place.json "$A"/$2_up4.png "$A/_hard_edge/" \
    && cp -rp "$A/redo" "$A/_hard_edge/"
}
for d in ${DRAGONS:-shadow ember stone glimmer storm}; do
  for age in ${AGES:-a1 a2 a3 a4}; do
    keep $d $age || { echo "!! $d $age keep failed"; exit 1; }
    if [ $age = a1 ]; then
      C=$("$PY" -c "import json; c=json.load(open('$d-puppet/ages/a1/_hard_edge/a1_place.json'))['canvas']; print(f'{c[0]}x{c[1]}')")
      "$PY" ../puppet/upscale.py $d-puppet/ages/a1/sheet_cut.png $d-puppet/ages/a1 a1 $C | tail -1
      bash $P/paint_babies.sh $d | grep -v "ALL DONE"
    else
      DRAGONS=$d AGES=$age bash $P/paint_ages.sh | grep -v "ALL DONE"
    fi
  done
done
echo ALL DONE
