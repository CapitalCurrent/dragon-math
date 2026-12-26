#!/bin/bash
# Paint the young, teen and grown-up of each round-2 pick big, pose-locked (PUPPET-PROCESS step 2). 2026-12-25.
cd "/f/Software Builds/math-facts/tools/dragon-morph/work" || exit 1
PY="/f/Software Builds/ComfyUI_Windows_portable/python_standalone/python.exe"
GEN="F:/Software Builds/ComfyUI_Windows_portable/cc-gen.py"
NEG="extra legs, extra limbs, five legs, six legs, extra arms, extra tail, two heads, wingless, one wing, missing wing, blurry, low quality, text, watermark, background scenery, smoke"
TAIL="standing up on its two hind legs with its two front legs held up like arms, highly detailed painterly children's storybook fantasy game art, clean plain white background"
declare -A LOOK=(
 [ember]="lava dragon with glossy charcoal-black scales and glowing red-orange lava cell markings, a dark red belly with glowing cracks, two dark red bat wings with black edges, curved black horns, a tail ending in a black arrowhead spade"
 [stone]="earth dragon with mossy green speckled stone-textured scales, a pale cream belly, two brown leathery bat wings, blunt grey stone horns, a round grey boulder club on the tail tip"
 [shadow]="shadow dragon with dark plum-black scales and bright glowing violet spots, a pale lilac belly, glowing violet eyes, two purple bat wings with glowing purple lightning in the wing skin, smooth curved purple horns, a long thin tail that ends in a curl of purple smoke"
 [glimmer]="golden dragon with shining golden coin-like scales, a cream belly, two translucent golden wings, spiral golden horns, golden ear frills, a tail with a golden flame-like plume tip"
 [storm]="storm dragon with deep teal-blue scales and glowing yellow lightning flecks, a pale cream belly, two dark teal storm-cloud bat wings with glowing yellow sparks, zigzag yellow lightning-bolt horns, a glowing lightning arrow tail tip"
)
declare -A AGE=([a2]="a chubby young" [a3]="a lean teenage" [a4]="a large powerful grown-up adult")

canvas() {  # an SDXL-sized canvas (~1.15 MP, multiples of 64) that fits the cut's shape
  "$PY" -c "
from PIL import Image; import math
b=Image.open('$1').getbbox(); a=(b[2]-b[0])/0.94/((b[3]-b[1])/0.88)
w=round(math.sqrt(1.15e6*a)/64)*64; h=round(1.15e6/w/64)*64; print(f'{w}x{h}')"
}
for d in ${DRAGONS:-ember stone glimmer storm shadow}; do
  for age in ${AGES:-a2 a3 a4}; do
    A=$d-puppet/ages/$age
    N="$NEG"; [ "$d" = shadow ] && N="${NEG%, smoke}"  # its tail tip IS a curl of smoke
    C=$(canvas $A/sheet_cut.png)
    "$PY" ../puppet/upscale.py $A/sheet_cut.png $A $age $C | tail -1
    "$PY" "$GEN" --tier daily --seed 501 --count 4 --out "$A/redo" --label $age \
      --init "$A/${age}_white.png" --denoise 0.42 --control "$A/${age}_white.png" --control-strength 0.65 --control-end 0.85 \
      --ref "$A/${age}_crop_white.png" --ref-weight 0.5 --neg "$N" --prompt "${AGE[$age]} ${LOOK[$d]}, $TAIL" 2>&1 | tail -1
    echo "== $d $age painted on $C"
  done
done
echo ALL DONE
