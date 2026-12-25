#!/usr/bin/env bash
# Looks sheets for the five other dragons (PUPPET-PROCESS.md step 1), Ryan's go 12/25.
# Each dragon: 2 looks x 4 seeds, Z-Image Turbo, 1536x640. Run with ComfyUI up on :8188.
# Usage: make_sheets.sh [dragon ...]   (default: all five)
set -u
P="/f/Software Builds/ComfyUI_Windows_portable/python_standalone/python.exe"
GEN="/f/Software Builds/ComfyUI_Windows_portable/cc-gen.py"
HERE="/f/Software Builds/math-facts/tools/dragon-morph/work/looks"

POSE="Side view, standing upright on two strong hind legs with the two front legs held up in front of the chest like little arms, a pair of wings on the shoulders raised up behind the back, long tail curled behind."
STYLE="Painterly children's storybook fantasy game art, soft brushwork, plain white background, no text, no letters."

core() { # $1 kind, $2 baby horn buds, $3 young horns, $4 teen horns, $5 adult horns
  echo "character design sheet of ONE $1 dragon at four ages standing in a row from left to right on the same ground line, each clearly bigger and older than the last: a tiny newborn baby hatchling with an oversized round head, huge eyes, stubby little legs, tiny wing nubs and $2; a chubby young dragon with small wings and $3; a lean teenage dragon with longer wings and $4; a large majestic adult with huge wings and $5. All four are clearly the same dragon with the same colours and markings. $POSE"
}

NEG="blurry, low quality, watermark, text, deformed, extra limbs"
run() { # $1 dragon, $2 label, $3 seed, $4 prompt, [$5 extra negative words]
  mkdir -p "$HERE/$1"
  "$P" "$GEN" --tier zimage --size 1536x640 --seed "$3" --count 4 --out "$HERE/$1" --label "$2" --sheet --prompt "$4" \
    --neg "$NEG${5:+, $5}" > "$HERE/$1/$2.log" 2>&1
  echo "$1 $2 done: $(ls "$HERE/$1" | grep -c "^$2_[0-9]*\.png$") pictures"
}

ember() {
  C=$(core "fire" "two little curved horn buds" "short curved horns" "growing curved black horns" "big curling black ram horns")
  run ember a 101 "$C deep crimson and charcoal-black scales cracked with glowing orange lava lines like a cooling lava egg, a glowing ember-orange belly, dark red pointed bat wings with glowing orange veins, curved black ram horns, flame-shaped spines down the back, a flickering flame tip on the tail. $STYLE"
  run ember b 201 "$C bright orange and red scales with dark lava-rock plates and glowing yellow-orange cracks between them, a golden-yellow belly, orange pointed bat wings with glowing edges, curved black ram horns, flame-shaped spines, a fiery tail tip. $STYLE"
}
# ember a/b came out orange with a flame on the tail tip: too close to a famous game's fire lizard.
# ember2 = the egg's own look (black lava rock with molten cracks), and no fire on the tail.
ember2() {
  C=$(core "lava rock" "two little black horn buds" "short black horns that curl forward" "growing black horns that curl forward" "big black horns that curl forward like a ram")
  NOFIRE="flame on the tail, fire on the tail tip, burning tail, orange skin, cream belly, pokemon"
  run ember c 301 "$C charcoal-black and deep maroon scales made of cooled lava rock, cracked all over with thin glowing molten-orange lines like the egg, dark smoky grey belly plates with glowing seams, dark maroon bat wings with glowing orange veins, black horns curling forward, jagged black rock spines down the back, the tail ends in a heavy spiked black lava-rock spade with glowing cracks, little embers floating around it. $STYLE" "$NOFIRE"
  run ember d 401 "$C dark obsidian-black glossy scales with a pattern of glowing red-orange lava cells like a cracked lava egg, a dark red belly with glowing orange cracks, wide dark red wings with black edges and glowing veins, swept-back black horns, a crest of short black rock spikes, a long tail ending in a black arrowhead spade, smoke curling from the nostrils. $STYLE" "$NOFIRE"
}
# more of ember c/d: seeds 305-308 and 405-408 (only 3 of the first 8 passed the checks)
ember3() {
  C=$(core "lava rock" "two little black horn buds" "short black horns that curl forward" "growing black horns that curl forward" "big black horns that curl forward like a ram")
  NOFIRE="flame on the tail, fire on the tail tip, burning tail, orange skin, cream belly, pokemon"
  run ember e 305 "$C charcoal-black and deep maroon scales made of cooled lava rock, cracked all over with thin glowing molten-orange lines like the egg, dark smoky grey belly plates with glowing seams, dark maroon bat wings with glowing orange veins, black horns curling forward, jagged black rock spines down the back, the tail ends in a heavy spiked black lava-rock spade with glowing cracks, little embers floating around it. $STYLE" "$NOFIRE"
  run ember f 405 "$C dark obsidian-black glossy scales with a pattern of glowing red-orange lava cells like a cracked lava egg, a dark red belly with glowing orange cracks, wide dark red wings with black edges and glowing veins, swept-back black horns, a crest of short black rock spikes, a long tail ending in a black arrowhead spade, smoke curling from the nostrils. $STYLE" "$NOFIRE"
}
stone() {
  C=$(core "earth" "two little blunt stone horn bumps" "short blunt stone horns" "sturdy blunt grey stone horns" "thick blunt grey stone horns")
  run stone a 101 "$C grey speckled stone-textured scales pitted like a river rock, patches of soft green moss with little trailing vines and tiny leaves growing on the back, shoulders and tail, a mossy green belly, small stubby rocky wings, short blunt grey stone horns, jagged rock plates along the spine, a heavy round boulder club on the tail tip. $STYLE"
  run stone b 201 "$C warm grey and brown rocky scales with green moss and vines, little ferns and tiny white flowers sprouting along the back, a sage green belly, small stubby stone wings with leafy edges, blunt brown stone horns, rock plates along the spine, a round boulder club tail. $STYLE"
}
shadow() {
  C=$(core "shadow" "two tiny sharp horn buds" "short thin straight horns" "longer thin sharp horns" "long thin sharp straight dark purple horns")
  run shadow a 101 "$C deep royal purple scales with glowing lilac vein patterns, wisps of purple smoke curling off its back and tail tip, a pale lavender belly, glowing violet eyes, tall narrow dark purple bat wings with lilac veins, tall pointed ears, thin sharp straight dark purple horns, two little fangs, an extra long whip tail. $STYLE"
  run shadow b 201 "$C dark plum scales with bright violet glowing markings, smoky wispy edges, a lilac belly, glowing violet eyes, tall purple bat wings with glowing violet veins, tiny purple lightning sparks around it, tall pointed ears, sharp straight dark horns, a long thin tail. $STYLE"
}
# ROUND 2 (Ryan + Iona 12/25, after picking): every dragon must have wings at EVERY age, two of them showing
# (in the picks, the babies and some young ones had none, and the side view hid the far wing), and the Shadow
# Fang baby's horns less lumpy, more stubby. Each picked look again, with the wings asked for at every age.
# Picks: ember F (f_407), stone A (a_101), shadow E (b_203), glimmer A (a_101), storm D (b_202).
core2() { # like core, but the baby and the young one have real wings too
  echo "character design sheet of ONE $1 dragon at four ages standing in a row from left to right on the same ground line, each clearly bigger and older than the last: a tiny newborn baby hatchling with an oversized round head, huge eyes, stubby little legs, two small wings and $2; a chubby young dragon with two wings and $3; a lean teenage dragon with two longer wings and $4; a large majestic adult with two huge wings and $5. All four are clearly the same dragon with the same colours and markings. $POSE Every one of the four dragons has TWO wings, even the tiny baby: the near wing and the far wing both raised up behind its back in a V shape, so both wings show at every age."
}
NOWING="wingless, no wings, one wing, single wing, missing wing"
round2() {
  NOFIRE="flame on the tail, fire on the tail tip, burning tail, orange skin, cream belly, pokemon"
  C=$(core2 "lava rock" "two little black horn buds" "short black horns that curl forward" "growing black horns that curl forward" "big black horns that curl forward like a ram")
  L="dark obsidian-black glossy scales with a pattern of glowing red-orange lava cells like a cracked lava egg, a dark red belly with glowing orange cracks, wide dark red wings with black edges and glowing veins, swept-back black horns, a crest of short black rock spikes, a long tail ending in a black arrowhead spade, smoke curling from the nostrils."
  run ember w 701 "$C $L $STYLE" "$NOFIRE, $NOWING"; run ember x 705 "$C $L $STYLE" "$NOFIRE, $NOWING"
  C=$(core2 "earth" "two little blunt stone horn bumps" "short blunt stone horns" "sturdy blunt grey stone horns" "thick blunt grey stone horns")
  L="grey speckled stone-textured scales pitted like a river rock, patches of soft green moss with little trailing vines and tiny leaves growing on the back, shoulders and tail, a mossy green belly, rocky wings with brown-red wing skin, short blunt grey stone horns, jagged rock plates along the spine, a heavy round boulder club on the tail tip."
  run stone w 701 "$C $L $STYLE" "$NOWING"; run stone x 705 "$C $L $STYLE" "$NOWING"
  C=$(core2 "shadow" "two short smooth stubby rounded horn nubs" "short smooth curved dark purple horns" "longer smooth curved dark purple horns" "long smooth curved dark purple horns")
  L="dark plum-black scales with bright glowing violet spots and markings, a pale lilac belly, glowing violet eyes, purple bat wings with purple lightning glowing in the wing skin, tall pointed ears, a long thin tail that ends in a curl of purple smoke."
  run shadow w 701 "$C $L $STYLE" "$NOWING, lumpy horns, knobbly horns, ridged horns, bumpy horns"; run shadow x 705 "$C $L $STYLE" "$NOWING, lumpy horns, knobbly horns, ridged horns, bumpy horns"
  C=$(core2 "golden light" "two tiny spiral horn buds" "short spiral golden horns" "growing spiral golden horns" "tall elegant spiral golden horns")
  L="shining golden scales like overlapping gold coins, a cream-white belly, golden wings, a feathery golden crest down the neck, long flowing ear frills, elegant spiral golden horns, a long flowing tail with a feathery plume tip, tiny sparkles around it."
  run glimmer w 701 "$C $L $STYLE" "$NOWING"; run glimmer x 705 "$C $L $STYLE" "$NOWING"
  C=$(core2 "storm" "two tiny zigzag horn buds" "short zigzag yellow horns" "growing zigzag lightning-shaped yellow horns" "big zigzag lightning-bolt shaped golden-yellow horns")
  L="deep sky blue and stormy blue-grey scales with bright yellow lightning stripes, a white-blue belly, dark blue wings with glowing yellow sparks in the wing skin, zigzag yellow lightning horns, bolt spines, a glowing yellow arrow tip on the tail, crackling yellow sparks."
  run storm w 701 "$C $L $STYLE" "$NOWING"; run storm x 705 "$C $L $STYLE" "$NOWING"
}
glimmer() {
  C=$(core "golden light" "two tiny spiral horn buds" "short spiral golden horns" "growing spiral golden horns" "tall elegant spiral golden horns")
  run glimmer a 101 "$C shining golden scales like overlapping gold coins, a cream-white belly, feathered angel-like white and gold wings, a feathery golden crest down the neck, long flowing ear frills, elegant spiral golden horns, a long flowing tail with a feathery plume tip, tiny sparkles around it. $STYLE"
  run glimmer b 201 "$C pale gold and pearl-white shimmering scales with warm sunny highlights, a soft cream belly, white feathered wings tipped with gold, a feathery crest, flowing ear frills, spiral pearl-gold horns, a long flowing plume tail, little twinkling sparkles. $STYLE"
}
# glimmer a/b drew bat wings; glimmer2 asks for real feathered wings (dragons.js: feathered wings + plume tail).
glimmer2() {
  C=$(core "golden light" "two tiny spiral horn buds" "short spiral golden horns" "growing spiral golden horns" "tall elegant spiral golden horns")
  NOBAT="bat wings, leathery wings, membrane wings, flame on the tail, fire, pokemon"
  run glimmer c 501 "$C shining pale-gold scales with a soft pearly glow, a cream-white belly, wings made of real white bird feathers tipped with gold like a swan's wings, a soft feathery golden mane down the neck, long flowing ear frills, elegant spiral golden horns, a long tail ending in a tuft of long white feathers, tiny twinkling sparkles around it. $STYLE" "$NOBAT"
}
storm() {
  C=$(core "storm" "two tiny zigzag horn buds" "short zigzag yellow horns" "growing zigzag lightning-shaped yellow horns" "big zigzag lightning-bolt shaped golden-yellow horns")
  run storm a 101 "$C teal blue and turquoise scales cracked with glowing yellow lightning lines, a pale blue belly, jagged storm-cloud wings in dark teal with glowing yellow edges, zigzag lightning-bolt shaped golden-yellow horns, lightning-bolt spines on the back, a forked lightning tail tip, little yellow sparks. $STYLE"
  run storm b 201 "$C deep sky blue and stormy blue-grey scales with bright yellow lightning stripes, a white-blue belly, jagged wings like storm clouds with yellow edges, zigzag yellow lightning horns, bolt spines, a forked tail tip, crackling yellow sparks. $STYLE"
}

# round 3, Shadow only (Ryan 12/25, after pick C = w_702): its baby showed one wing, and a hand-added copy
# of that wing looked wrong. Redraw the sheet with C's look and BOTH baby wings shown, then ask again.
shadow3() {
  C=$(core2 "shadow" "two short smooth stubby rounded horn nubs" "short smooth curved dark purple horns" "longer smooth curved dark purple horns" "long smooth curved dark purple horns")
  L="dark plum-black scales with bright glowing violet spots and markings, a pale lilac belly, glowing violet eyes, purple bat wings with purple lightning glowing in the wing skin, tall pointed ears, a long thin tail that ends in a curl of purple smoke."
  B="The tiny baby clearly shows BOTH of its small bat wings, one rising behind each shoulder, just like the bigger ones."
  N="$NOWING, lumpy horns, knobbly horns, ridged horns, bumpy horns, wing hidden behind the head"
  run shadow y 801 "$C $B $L $STYLE" "$N"
  run shadow z 805 "$C $B Three-quarter side view, all four facing left. $L $STYLE" "$N"
}
# z ("three-quarter side view") hid the far wing again (z_805: one wing at every age), so stop z after one
# and draw more of y: of y_801-804 only 801 had two wings at all four ages (802, 803 drew 3 dragons).
shadow3b() {
  C=$(core2 "shadow" "two short smooth stubby rounded horn nubs" "short smooth curved dark purple horns" "longer smooth curved dark purple horns" "long smooth curved dark purple horns")
  L="dark plum-black scales with bright glowing violet spots and markings, a pale lilac belly, glowing violet eyes, purple bat wings with purple lightning glowing in the wing skin, tall pointed ears, a long thin tail that ends in a curl of purple smoke."
  B="The tiny baby clearly shows BOTH of its small bat wings, one rising behind each shoulder, just like the bigger ones."
  N="$NOWING, lumpy horns, knobbly horns, ridged horns, bumpy horns, wing hidden behind the head"
  run shadow v 809 "$C $B $L $STYLE" "$N"
  run shadow u 813 "$C $B $L $STYLE" "$N"
}

for d in "${@:-ember stone shadow glimmer storm}"; do for x in $d; do $x; done; done
echo ALL DONE
