#!/bin/bash
# Paint the round-2 babies big, pose-locked (PUPPET-PROCESS step 2.3). 2026-12-25.
cd "/f/Software Builds/math-facts/tools/dragon-morph/work" || exit 1
PY="/f/Software Builds/ComfyUI_Windows_portable/python_standalone/python.exe"
GEN="F:/Software Builds/ComfyUI_Windows_portable/cc-gen.py"
NEG="extra legs, extra limbs, five legs, six legs, extra arms, extra tail, two heads, wingless, one wing, missing wing, blurry, low quality, text, watermark, background scenery"
TAIL="standing up on its two hind legs with its two front legs held up like arms, highly detailed painterly children's storybook fantasy game art, clean plain white background"

up() { "$PY" ../puppet/upscale.py $1-puppet/ages/a1/sheet_cut.png $1-puppet/ages/a1 a1 $2 | tail -1; }
paint() {
  local d=$1; shift
  local A=$d-puppet/ages/a1
  "$PY" "$GEN" --tier daily --seed 501 --count 4 --out "$A/redo" --label a1 \
    --init "$A/a1_white.png" --denoise 0.42 --control "$A/a1_white.png" --control-strength 0.65 --control-end 0.85 \
    --ref "$A/a1_crop_white.png" --ref-weight 0.5 --neg "$NEG" --prompt "$1, $TAIL" 2>&1 | tail -2
  echo "== $d painted"
}

for step in "$@"; do
  case $step in
    up) up stone 1216x832; up glimmer 1024x1024; up storm 1088x1024 ;;
    ember) paint ember "a cute baby lava dragon hatchling with glossy charcoal-black scales and glowing red-orange lava cell markings, a dark red belly, two dark red bat wings with black edges, curved black horns, a tail ending in a black arrowhead spade" ;;
    stone) paint stone "a cute baby earth dragon hatchling with mossy green speckled stone-textured scales, a pale cream belly, two brown leathery bat wings spread wide, short blunt grey stone horns, a round grey boulder club on the tail tip" ;;
    glimmer) paint glimmer "a cute baby golden dragon hatchling with shining golden scales, a cream belly, two translucent golden wings, spiral golden horns, golden ear frills, a tail with a golden flame-like plume tip" ;;
    storm) paint storm "a cute baby storm dragon hatchling with deep teal-blue scales and glowing yellow lightning flecks, a pale cream belly, two dark teal storm-cloud bat wings with glowing yellow sparks, zigzag yellow lightning-bolt horns" ;;
    shadow) paint shadow "a cute baby shadow dragon hatchling with dark plum-black scales and glowing violet spots, a pale lilac belly, big glowing violet eyes, two small purple bat wings spread wide, two short smooth stubby rounded purple horn nubs, a curled tail with a wisp of purple smoke" ;;
  esac
done
echo ALL DONE
