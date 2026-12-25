// THE FROST WING PUPPET (v2.10.0) - Iona's dragon, cut into parts that this code moves.
//
// Four paintings (baby, young, teen, grown-up), all from her sheet F "Pale Ice". Each painting is
// cut into parts (wing, body, tail, head, jaw, closed eye, antlers); every part has a deeper-blue
// twin and a white glow twin. She grows a little every right answer (the GROW table), and three
// frost swirls (answers 6, 11, 17) change how she looks without changing how big she is. The egg
// cracks along its ferns and shatters into real pieces of the egg picture. The floor answers back:
// ripples and splashes in the puddle, dust on the rock, soft shadows, a reflection.
//
// This is the engine of the approved round 2 page (tools/dragon-morph/puppet/round2.html), moved
// into the game. Its look and timing are unchanged; what changed is how it is driven: the game feeds
// it right answers (feed), the screen layout gives it a camera (setView), and it reports her age.
//
// The legs are never redrawn or moved: two hind legs on the floor, two front legs held up like arms,
// at every age (Iona counts them).
//
// Everything is drawn in CAVE px: the cave painting is 1600 x 900, the floor line is y = 790.

export const FLOOR = 790;
export const NEST = 520;
const ES = 0.75;          // the egg picture, cave px per egg px
const TAIL_ROOM = 250;    // her tail tip never goes left of this as she grows

// her four ages (sc = painting px per sheet px; K = cave px per sheet px)
const K = 1.04;
export const AGES = [
  { id: 'a1', name: 'baby', sc: 3.9079, breath: 3.0, jaw: -22 },
  { id: 'a2', name: 'young', sc: 3.0687, breath: 3.4, jaw: -17 },
  { id: 'a3', name: 'teen', sc: 2.3015, breath: 3.8, jaw: -16 },
  { id: 'a4', name: 'grown-up', sc: 1.7754, breath: 4.2, jaw: -15 },
];
AGES.forEach(A => { A.ks = K / A.sc; });
// the answers each age lasts; 6, 11 and 17 are the swirls. Answers 1-2 crack the egg, 3 hatches her.
export const SPANS = [[3, 5], [6, 10], [11, 16], [17, 20]];
export const ageFor = n => { for (let i = 3; i >= 0; i--) if (n >= SPANS[i][0]) return i; return -1; };

// ---- how she grows, answer by answer (worked out from the four paintings: tools/dragon-morph/puppet/growth/grow_plan.py).
// Each row: size (cave px per painting px) · wings · head · tail tip · antlers · body width · body height · deeper blue.
// Her eye height grows the same 7.5 % every answer; her face never shrinks; each age looks like its own painting in
// the middle of its answers; each age also has a row for the swirl answer, so she grows to it before the swap.
export const GROW = [
  { n0: 3, rows: [
    [0.2129, 1, 1, 1, 1, 1, 1, 0],                                  // 3 (hatch)
    [0.2195, 1.0432, 1.0432, 1.0432, 1, 0.9767, 1.0433, 0.05],      // 4
    [0.2315, 1.097, 0.9887, 1.0129, 1.1073, 0.9533, 1.0867, 0.1],   // 5
    [0.2442, 1.1539, 0.9374, 0.9837, 1.226, 0.93, 1.13, 0.15],      // 6 (inside the swirl)
  ] },
  { n0: 6, rows: [
    [0.2424, 0.9903, 1.2684, 1.1617, 0.784, 1, 1, 0.15],            // 6
    [0.2666, 0.9994, 1.1536, 1.0824, 0.8681, 1, 1, 0.2],            // 7
    [0.2925, 1.0104, 1.0512, 1.0104, 0.9612, 1, 1, 0.25],           // 8
    [0.3111, 1.0319, 0.9883, 0.9898, 0.9992, 0.9833, 1.03, 0.3],    // 9
    [0.3307, 1.0545, 0.9298, 0.9703, 1.0386, 0.9667, 1.06, 0.35],   // 10
    [0.3513, 1.0784, 0.8754, 0.9518, 1.0797, 0.95, 1.09, 0.4],      // 11 (inside the swirl)
  ] },
  { n0: 11, rows: [
    [0.332, 1.0168, 1.3185, 1.1284, 0.8608, 1, 1, 0.4],             // 11
    [0.3622, 1.0127, 1.2089, 1.0779, 0.8948, 1, 1, 0.45],           // 12
    [0.3946, 1.0097, 1.1096, 1.0309, 0.9302, 1, 1, 0.5],            // 13
    [0.4294, 1.0124, 1.0199, 1.0287, 0.9899, 1, 1, 0.55],           // 14
    [0.4592, 1.0378, 1.0612, 1.0889, 0.9699, 1, 1, 0.6],            // 15
    [0.4909, 1.064, 1.1043, 1.1528, 0.9503, 1, 1, 0.65],            // 16
    [0.5248, 1.0912, 1.1495, 1.2207, 0.9312, 1, 1, 0.7],            // 17 (inside the swirl)
  ] },
  { n0: 17, rows: [
    [0.5133, 0.9631, 0.9419, 0.9179, 1.031, 1, 1, 0.7],             // 17
    [0.5488, 0.9875, 0.9802, 0.9718, 1.0102, 1, 1, 0.75],           // 18
    [0.5883, 1, 1, 1, 1, 1, 1, 0.8],                                // 19
    [0.6326, 1, 1, 1, 1, 1, 1, 0.85],                               // 20
  ] },
];
const KEYS = ['size', 'ws', 'hs', 'ts', 'as', 'sx', 'sy', 'tint'];

// ---- 2D matrices [a b c d e f] ----
const mul = (m, n) => [m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1], m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3], m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5]];
const T = (x, y) => [1, 0, 0, 1, x, y];
const S = (x, y = x) => [x, 0, 0, y, 0, 0];
const R = d => { const r = d * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
const about = (m, p) => mul(mul(T(p[0], p[1]), m), T(-p[0], -p[1]));
const at = (m, p) => [m[0]*p[0]+m[2]*p[1]+m[4], m[1]*p[0]+m[3]*p[1]+m[5]];
const css = m => 'matrix(' + m.map(v => +v.toFixed(4)).join(' ') + ')';
const lerp = (a, b, u) => a + (b - a) * u;
const clamp = (u, a = 0, b = 1) => Math.min(b, Math.max(a, u));
const easeOut = u => 1 - (1 - u) ** 3;
const easeIn = u => u * u;
const back = u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;   // overshoots a little, then settles: a "puff"
const rand = (a, b) => a + Math.random() * (b - a);

// her growth at answer nv of age i (a fraction while she is growing; a little past the ends for the overshoot)
export function grow(i, nv) {
  const G = GROW[i], last = G.rows.length - 1;
  const x = clamp(nv - G.n0, -0.35, last + 0.35), k = clamp(Math.floor(x), 0, last - 1), u = x - k;
  const a = G.rows[k], b = G.rows[k + 1], q = {};
  KEYS.forEach((key, j) => { q[key] = a[j] + (b[j] - a[j]) * u; });
  q.tint = clamp(q.tint, 0, 0.85);
  return q;
}

// how high a point of her painting stands above the floor (cave px), at rest, for growth q (from grow()):
// through her head's size, the taller/slimmer body stretch and her size. For the checks (her eye must climb
// every answer and never drop at a swirl).
export function heightAbove(rig, q, point, onHead = true) {
  const f = rig.feet, P = rig.pivots;
  const body = about(S(q.sx, q.sy), f);
  const head = onHead ? mul(about(S(1 / q.sx, 1 / q.sy), P.headscale), about(S(q.hs), P.headscale)) : [1, 0, 0, 1, 0, 0];
  const p = at(mul(body, head), point);
  return (f[1] - p[1]) * q.size;
}

const EGG = mul(T(NEST - 128 * ES, FLOOR - 395 * ES), S(ES, ES));
const EGG_MID = at(EGG, [128, 170]);
export const EGG_TARGET = EGG_MID;
// the puddle painted on the cave floor (traced from the painting 12/24; the first outline missed it by up to 150 px):
// where her feet (or a falling eggshell bit) make a splash, not dust. WET = where the water crosses the floor line.
const WET = [408, 700];
const wet = x => x > WET[0] && x < WET[1];
const wetness = x => clamp((x - WET[0]) / 24) * clamp((WET[1] - x) / 24);   // 0 on the rock, 1 in the water
const MIR = [1, 0, 0, -1, 0, 2 * FLOOR];   // upside down about the floor line
export const PUDDLE = 'M460 768 L560 764 L680 766 L725 772 L722 782 L700 792 L650 800 L628 808 L612 822 L590 838 L560 852 ' +
  'L520 864 L470 869 L400 871 L330 871 L296 867 L298 840 L316 819 L345 812 L380 806 L404 797 L410 786 L430 776 Z';
// the puddle's soft edge (tools/dragon-morph/puppet/puddle_mask.py, from PUDDLE): the reflections fade out at the
// water's edge instead of being cut by a line, and are a little weaker nearer the viewer. Its box, cave px:
// the game's skill names -> her powers
export const POWER_OF = { 'Snowflake': 'snowflake', 'Ice Shard': 'shard', 'Freeze Breath': 'breath', 'Blizzard': 'blizzard', 'Absolute Zero': 'zero' };
export const PUDDLE_BOX = { x: 284, y: 752, w: 453, h: 131 };
const PUDDLE_PTS = [...PUDDLE.matchAll(/[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);
export function inPuddle(x, y) {   // is (x, y) on the water (the painted puddle)?
  let inside = false;
  for (let i = 0, j = PUDDLE_PTS.length - 1; i < PUDDLE_PTS.length; j = i++) {
    const [xi, yi] = PUDDLE_PTS[i], [xj, yj] = PUDDLE_PTS[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// a repeatable random (the frost ferns look the same every time)
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// a six-armed snowflake, radius 14
const FLAKE = (() => {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    const pt = (r, o) => `${(c * r - s * o).toFixed(2)} ${(s * r + c * o).toFixed(2)}`;
    d += `M0 0L${pt(14, 0)}`;
    for (const [r, l] of [[5.6, 4.2], [9.6, 3]]) d += `M${pt(r, 0)}L${pt(r + l * 0.8, l)}M${pt(r, 0)}L${pt(r + l * 0.8, -l)}`;
  }
  return d;
})();
const STAR = 'M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z';
const NS = 'http://www.w3.org/2000/svg';

// ---- loading: the rigs (small JSON) and every part picture, fetched once per page and shared ----
const cache = {};
const loadImage = src => new Promise((ok, bad) => { const i = new Image(); i.onload = ok; i.onerror = () => bad(new Error(src)); i.src = src; });
export function assetList(egg, rigs) {
  const list = Object.keys(egg.parts).map(n => `egg/${n}.webp`);
  rigs.forEach((r, i) => Object.keys(r.parts).forEach(n => {
    if (n === 'glow') return;
    const d = AGES[i].id;
    list.push(`${d}/${n}.webp`, `${d}/${n}_deep.webp`);
    if (n !== 'eye_shut') list.push(`${d}/${n}_glow.webp`);
  }));
  rigs.forEach((r, i) => { if (r.wet) list.push(`${AGES[i].id}/feet_wet.webp`); });
  list.push('puddle_mask.webp');
  return list;
}
export function loadFrost(base, version = '') {
  const key = base + '|' + version;
  if (cache[key]) return cache[key];
  const q = version ? `?v=${version}` : '';
  const json = p => fetch(`${base}/${p}${q}`).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
  cache[key] = Promise.all([json('egg/egg.json'), ...AGES.map(A => json(`${A.id}/rig.json`))])
    .then(js => {
      const egg = js[0], rigs = js.slice(1);
      return Promise.all(assetList(egg, rigs).map(s => loadImage(`${base}/${s}${q}`))).then(() => ({ egg, rigs }));
    });
  cache[key].catch(() => { delete cache[key]; });   // a failed load can be tried again
  return cache[key];
}

let instances = 0;

// svg: the <svg> to draw into (cave px). top: an optional second <svg> above the game's buttons, with the same
// view, for the number that flies into her mouth. cave: the cave painting's URL. onAge(i): her age changed
// (-1 egg, 0 baby .. 3 grown-up). onReady(): every picture is in.
export function createFrostPuppet({ svg, top = null, base, version = '', cave, onAge, onReady }) {
  const P = `fw${++instances}-`;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const q = version ? `?v=${version}` : '';
  const url = id => `url(#${P}${id})`;

  let egg = null, rigs = [], ages = [], parts = {}, dead = false, raf = 0;
  let vb = [0, 0, 1600, 900], covers = true;
  let clock = 0, last = 0;
  const timers = [], actions = [], sprites = [], jobs = [];
  const after = (s, fn) => timers.push({ at: clock + s, fn });
  const play = (dur, fn, done) => actions.push({ t0: clock, dur, fn, done });
  const st = { n: 0, stage: 0, hatched: false, overlay: [0, 0, 0], inner: 0, age: -1, nv: 0, axOff: 0, glow: 0, nest: 1,
    busy: false, nextBlink: 2, nextFlick: 4, nextSettle: 7, nextTwinkle: 1, lastB: 0 };
  let pendingJump = 0;   // where to start once the pictures are in
  let speed = 1;         // 1 = real time (the review page has a slow motion)

  function build() {
    const defs = el('defs', {}, svg);
    defs.innerHTML = `
      <radialGradient id="${P}pool"><stop offset="0" stop-color="#9fe8ff" stop-opacity=".28"/><stop offset="1" stop-color="#9fe8ff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}puff"><stop offset="0" stop-color="#f2fcff" stop-opacity=".9"/><stop offset=".55" stop-color="#bdefff" stop-opacity=".35"/><stop offset="1" stop-color="#bdefff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}dust"><stop offset="0" stop-color="#aebdcc" stop-opacity=".75"/><stop offset=".6" stop-color="#7f93a8" stop-opacity=".3"/><stop offset="1" stop-color="#7f93a8" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}flash"><stop offset="0" stop-color="#ffffff" stop-opacity="1"/><stop offset=".4" stop-color="#c9f4ff" stop-opacity=".75"/><stop offset="1" stop-color="#8be9ff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}frost"><stop offset="0" stop-color="#ffffff" stop-opacity=".0"/><stop offset=".55" stop-color="#e8fbff" stop-opacity=".55"/><stop offset=".8" stop-color="#bdefff" stop-opacity=".35"/><stop offset="1" stop-color="#8be9ff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}shade"><stop offset="0" stop-color="#01060f" stop-opacity="1"/><stop offset="1" stop-color="#01060f" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}contact"><stop offset="0" stop-color="#01050c" stop-opacity="1"/><stop offset=".5" stop-color="#01050c" stop-opacity=".75"/><stop offset="1" stop-color="#01050c" stop-opacity="0"/></radialGradient>
      <linearGradient id="${P}fadeB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04070d" stop-opacity="0"/><stop offset="1" stop-color="#04070d" stop-opacity="1"/></linearGradient>
      <linearGradient id="${P}fadeT" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#04070d" stop-opacity="0"/><stop offset="1" stop-color="#04070d" stop-opacity="1"/></linearGradient>
      <linearGradient id="${P}fadeL" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#04070d" stop-opacity="0"/><stop offset="1" stop-color="#04070d" stop-opacity="1"/></linearGradient>
      <linearGradient id="${P}fadeR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#04070d" stop-opacity="0"/><stop offset="1" stop-color="#04070d" stop-opacity="1"/></linearGradient>
      <mask id="${P}puddle" maskUnits="userSpaceOnUse" x="${PUDDLE_BOX.x}" y="${PUDDLE_BOX.y}" width="${PUDDLE_BOX.w}" height="${PUDDLE_BOX.h}">
        <image href="${base}/puddle_mask.webp${q}" x="${PUDDLE_BOX.x}" y="${PUDDLE_BOX.y}" width="${PUDDLE_BOX.w}" height="${PUDDLE_BOX.h}" preserveAspectRatio="none"/></mask>
      <linearGradient id="${P}maw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22123a"/><stop offset="1" stop-color="#8a3a62"/></linearGradient>
      <g id="${P}flakeG"><path d="${FLAKE}" fill="none" stroke="#9fdcff" stroke-width="3.2" stroke-opacity=".45" stroke-linecap="round"/><path d="${FLAKE}" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/></g>
      <linearGradient id="${P}ice" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3f93c9" stop-opacity=".85"/><stop offset=".55" stop-color="#a9e6fb" stop-opacity=".9"/><stop offset="1" stop-color="#f4fdff" stop-opacity=".95"/></linearGradient>
      <linearGradient id="${P}iceSheet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eefbff" stop-opacity=".5"/><stop offset=".5" stop-color="#cdeffc" stop-opacity=".3"/><stop offset="1" stop-color="#b9e6fa" stop-opacity=".4"/></linearGradient>
      <linearGradient id="${P}icicle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8feff" stop-opacity=".95"/><stop offset=".6" stop-color="#bfeefe" stop-opacity=".85"/><stop offset="1" stop-color="#8fd8f5" stop-opacity=".6"/></linearGradient>
      <radialGradient id="${P}frame" cx=".5" cy=".5" r=".72"><stop offset=".58" stop-color="#e6f8ff" stop-opacity="0"/><stop offset=".86" stop-color="#e6f8ff" stop-opacity=".42"/><stop offset="1" stop-color="#f4fcff" stop-opacity=".9"/></radialGradient>
      <clipPath id="${P}puddleClip"><path d="${PUDDLE}"/></clipPath>
      <clipPath id="${P}iceReveal"><circle cx="0" cy="0" r="0"/></clipPath>
      <clipPath id="${P}zeroReveal"><circle cx="0" cy="0" r="0"/></clipPath>`;
    parts.iceReveal = defs.querySelector(`#${P}iceReveal circle`);
    parts.zeroReveal = defs.querySelector(`#${P}zeroReveal circle`);
    // past the edges of the painting (a tall phone shows more than the painting): the dark of the cave
    el('rect', { x: -6000, y: -6000, width: 13600, height: 12900, fill: '#04070d' }, svg);
    el('image', { href: cave, x: 0, y: 0, width: 1600, height: 900, preserveAspectRatio: 'xMidYMid slice' }, svg);
    parts.edges = el('g', { display: 'none' }, svg);
    el('rect', { x: -10, y: 812, width: 1620, height: 90, fill: url('fadeB') }, parts.edges);
    el('rect', { x: -10, y: -2, width: 1620, height: 60, fill: url('fadeT') }, parts.edges);
    el('rect', { x: -2, y: -10, width: 70, height: 920, fill: url('fadeL') }, parts.edges);
    el('rect', { x: 1532, y: -10, width: 70, height: 920, fill: url('fadeR') }, parts.edges);
    parts.pool = el('ellipse', { cx: NEST + 60, cy: FLOOR + 6, rx: 360, ry: 46, fill: url('pool') }, svg);
    const img = (parent, dir, name, p, extra) => el('image', Object.assign({ href: `${base}/${dir}/${name}.webp${q}`, x: p.x, y: p.y, width: p.w, height: p.h }, extra || {}), parent);
    const E = egg.parts;
    // reflections in the puddle: the egg and her lower half (body + tail) drawn again upside down about the floor
    // line, clipped to the water. Only what can show in the water is drawn, so it costs a few draws, not a copy of
    // her (an SVG <use> of her live group halved the frame rate on Safari).
    // shadows: the moonlight comes in from the cave mouth on the right, so they fall to the left. They sit ON the
    // floor line (a shadow reaching out in front of the feet reads as something floating above the floor), and the
    // reflection is drawn over them: in water it is the reflection, not a dark shadow, that meets her feet.
    parts.eggCast = el('ellipse', { cx: NEST - 70, cy: FLOOR + 2, rx: 150, ry: 11, fill: url('shade'), opacity: 0 }, svg);
    parts.eggShade = el('ellipse', { cx: NEST + 8, cy: FLOOR - 1, rx: 104, ry: 9, fill: url('contact'), opacity: 0 }, svg);
    parts.cast = el('ellipse', { cx: NEST, cy: FLOOR + 3, rx: 160, ry: 12, fill: url('shade'), opacity: 0 }, svg);
    parts.shadow = el('ellipse', { cx: NEST, cy: FLOOR, rx: 160, ry: 12, fill: url('contact'), opacity: 0 }, svg);
    parts.reflect = el('g', { mask: url('puddle'), opacity: 0.46 }, svg);
    // the nest meets its reflection where it touches the water (Ryan 12/25: "no gap between the bottom of the rock
    // nest and the reflection"): the back stones and the shell flip about where the middle of the nest sits on the
    // water; the front stones' reflection is baked, flipped about each column's own contact (water_line.py).
    const backLine = (egg.reflect && egg.reflect.back_line) || 395;
    parts.eggR = el('g', {}, parts.reflect);
    const eggBackR = el('g', { transform: css(mul(EGG, [1, 0, 0, -1, 0, 2 * backLine])) }, parts.eggR);
    img(eggBackR, 'egg', 'pile_back', E.pile_back);
    parts.shellR = el('g', {}, eggBackR);
    img(parts.shellR, 'egg', 'shell', E.shell);
    const eggFrontR = el('g', { transform: css(E.pile_front_r ? EGG : mul(MIR, EGG)) }, parts.eggR);
    img(eggFrontR, 'egg', E.pile_front_r ? 'pile_front_r' : 'pile_front', E.pile_front_r || E.pile_front);
    parts.reflectMarks = el('g', {}, parts.reflect);   // the ice crystals standing in the water
    parts.floorFx = el('g', {}, svg);   // ripples, on the water under her
    buildIce();                          // the frozen puddle (Freeze Breath)
    // the snow that settles after her Blizzard (snow_cover.py; not waited for at the start: it loads meanwhile)
    parts.snow = el('image', { href: `${base}/snow.webp${q}`, x: 0, y: 0, width: 1600, height: 900, preserveAspectRatio: 'xMidYMid slice', opacity: 0, display: 'none' }, svg);
    parts.marksBack = el('g', {}, svg);  // marks on the floor behind her feet: snowflakes, crystals at the back

    parts.world = el('g', {}, svg);
    parts.eggG = el('g', { transform: css(EGG) }, parts.world);
    img(parts.eggG, 'egg', 'pile_back', E.pile_back);
    parts.shell = el('g', {}, parts.eggG);
    img(parts.shell, 'egg', 'shell', E.shell);
    parts.inner = img(parts.shell, 'egg', 'inner', E.inner);
    parts.o = [1, 2, 3].map(k => img(parts.shell, 'egg', 'o' + k, E['o' + k]));
    img(parts.eggG, 'egg', 'pile_front', E.pile_front);
    if (E.pile_wet) img(parts.eggG, 'egg', 'pile_wet', E.pile_wet);   // the nest's lowest pixels under the water

    // each age: the same puppet, cut from its own painting; every part has a deeper-blue twin and a white glow twin
    const dragons = el('g', {}, parts.world);
    ages = rigs.map((rig, i) => {
      const dir = AGES[i].id, K2 = rig.parts, GB = rig.glow_boxes, g = { deep: [], glows: [] };
      const dual = (parent, name) => {
        img(parent, dir, name, K2[name]);
        g.deep.push(img(parent, dir, name + '_deep', K2[name], { opacity: 0, display: 'none' }));
        if (name !== 'eye_shut') g.glows.push(img(parent, dir, name + '_glow', GB[name], { opacity: 0, display: 'none' }));
      };
      g.root = el('g', { display: 'none' }, dragons);
      g.rRoot = el('g', { display: 'none' }, parts.reflect);
      g.rBody = el('g', {}, g.rRoot); img(g.rBody, dir, 'base', K2.base);
      g.rTail = el('g', {}, g.rBody); img(g.rTail, dir, 'tail', K2.tail);
      g.body = el('g', {}, g.root);
      if (K2.farwing) { g.far = el('g', {}, g.body); dual(g.far, 'farwing'); }
      g.wing = el('g', {}, g.body); dual(g.wing, 'wing'); g.sparkWing = el('g', {}, g.wing);
      dual(g.body, 'base'); g.sparkBase = el('g', {}, g.body);
      g.tail = el('g', {}, g.body); dual(g.tail, 'tail');
      if (rig.wet) g.wet = img(g.body, dir, 'feet_wet', rig.wet, { opacity: 0 });   // her toes under the water
      g.head = el('g', {}, g.body);
      g.maw = el('path', { fill: url('maw') }, g.head);
      dual(g.head, 'head');
      if (rig.fangs) el('path', { d: rig.fangs, fill: '#f4fbff', stroke: '#9fc6dc', 'stroke-width': 1 }, g.head);
      g.jaw = el('g', {}, g.head); dual(g.jaw, 'jaw');
      g.eye = el('g', { opacity: 0 }, g.head); dual(g.eye, 'eye_shut');
      g.antler = el('g', {}, g.head); dual(g.antler, 'antler');
      g.sparkHead = el('g', {}, g.head);
      return g;
    });

    parts.marksFront = el('g', {}, svg);   // marks in front of her: crystals at the front, the frost of Absolute Zero
    parts.shards = el('g', { transform: css(EGG) }, svg);
    parts.pieces = egg.pieces.map(p => {
      const g = el('g', { display: 'none' }, parts.shards);
      img(g, 'egg', p.id, E[p.id]);
      return { g, cx: p.cx, cy: p.cy };
    });
    parts.fx = el('g', {}, svg);

    // the number she eats flies ABOVE the game's buttons when there is a top layer (so it never passes behind them)
    if (top) {
      const tdefs = el('defs', {}, top);
      tdefs.innerHTML = `
        <radialGradient id="${P}ball" cx=".35" cy=".35" r=".75"><stop offset="0" stop-color="#e1f5fe"/><stop offset="1" stop-color="#4fc3f7"/></radialGradient>
        <radialGradient id="${P}halo"><stop offset="0" stop-color="#8be9ff" stop-opacity=".55"/><stop offset="1" stop-color="#8be9ff" stop-opacity="0"/></radialGradient>`;
      parts.topFx = el('g', {}, top);
    } else {
      const ndefs = el('defs', {}, svg);
      ndefs.innerHTML = `
        <radialGradient id="${P}ball" cx=".35" cy=".35" r=".75"><stop offset="0" stop-color="#e1f5fe"/><stop offset="1" stop-color="#4fc3f7"/></radialGradient>
        <radialGradient id="${P}halo"><stop offset="0" stop-color="#8be9ff" stop-opacity=".55"/><stop offset="1" stop-color="#8be9ff" stop-opacity="0"/></radialGradient>`;
      parts.topFx = parts.fx;
    }
  }

  function idle(t) {
    const A = AGES[Math.max(0, st.age)], b = Math.sin(2 * Math.PI * t / A.breath);
    return {
      b,
      wing: -2.5 * (0.5 + 0.5 * b) * calm,
      head: 1.1 * Math.sin(2 * Math.PI * t / (A.breath * 1.27) + 0.7) * calm,
      headDY: 2 * Math.sin(2 * Math.PI * t / (A.breath * 1.27) + 2.1) * calm,
      jaw: 0, tail: 1.2 * Math.sin(2 * Math.PI * t / 2.9) * calm, eye: 0,
      sx: 1 - 0.004 * b * calm, sy: 1 + 0.012 * b * calm, pop: 1, hop: 0, alpha: 1, eggRot: 0,
    };
  }

  function pose() {
    const p = idle(clock);
    if (st.stage > 0 && !st.hatched) {
      const amp = [0, 1.0, 2.0, 2.6][st.stage] * calm, per = [1, 1.9, 1.15, 0.6][st.stage];
      p.eggRot = amp * Math.sin(2 * Math.PI * clock / per);
    }
    if (!st.hatched) p.alpha = 0;
    for (let i = actions.length - 1; i >= 0; i--) {
      const a = actions[i], u = clamp((clock - a.t0) / a.dur);
      a.fn(u, p);
      if (u >= 1) { actions.splice(i, 1); a.done && a.done(); }
    }
    return p;
  }

  // where she stands and how big she is, at answer nv of an age
  const sizeOf = (i, nv) => grow(i, nv).size;
  function anchorOf(i, nv) {
    const r = rigs[i];
    return Math.max(NEST, TAIL_ROOM + (r.bbox[2] - r.feet[0]) * sizeOf(i, nv));   // keep her tail on screen as she grows
  }
  const feetX = () => anchorOf(st.age, st.nv) + st.axOff;

  const M = { root: null, body: null, head: null };
  function render(p) {
    const ro = (0.46 * (1 - 0.6 * marks.ice)).toFixed(3);
    if (ro !== parts.reflectAt) { parts.reflect.setAttribute('opacity', ro); parts.reflectAt = ro; }
    parts.shell.setAttribute('transform', `rotate(${p.eggRot.toFixed(3)} 128 336)`);
    parts.shellR.setAttribute('transform', `rotate(${p.eggRot.toFixed(3)} 128 336)`);
    parts.eggR.setAttribute('opacity', st.nest.toFixed(3));
    const pulse = 0.84 + 0.16 * Math.sin(2 * Math.PI * clock / 1.4);
    parts.o.forEach((o, k) => o.setAttribute('opacity', (st.overlay[k] * (k === 2 ? 1 : pulse)).toFixed(3)));
    parts.inner.setAttribute('opacity', (st.inner * pulse).toFixed(3));
    parts.eggG.setAttribute('opacity', st.nest.toFixed(3));
    parts.eggShade.setAttribute('opacity', (0.55 * st.nest).toFixed(3));
    parts.eggCast.setAttribute('opacity', (0.42 * st.nest).toFixed(3));
    if (st.age < 0) { parts.shadow.setAttribute('opacity', 0); parts.cast.setAttribute('opacity', 0); return; }

    const i = st.age, r = rigs[i], g = ages[i], q2 = grow(i, st.nv);
    const ks = q2.size * p.pop, ax = anchorOf(i, st.nv) + st.axOff, f = r.feet;
    const root = mul(T(ax, FLOOR - p.hop), mul(S(-ks, ks), T(-f[0], -f[1])));   // mirrored: she faces the cave mouth
    g.root.setAttribute('opacity', p.alpha.toFixed(3));
    g.root.setAttribute('transform', css(root));
    // taller and slimmer: the body stretches about her feet; her head and wings keep their own shape
    const body = about(S(p.sx * q2.sx, p.sy * q2.sy), f);
    g.body.setAttribute('transform', css(body));
    const Pv = r.pivots, un = c => about(S(1 / q2.sx, 1 / q2.sy), c);
    if (g.far) g.far.setAttribute('transform', css(mul(un(Pv.farwing), about(mul(R(p.wing * 0.6), S(q2.ws)), Pv.farwing))));
    g.wing.setAttribute('transform', css(mul(un(Pv.wing), about(mul(R(p.wing), S(q2.ws)), Pv.wing))));
    const tail = css(about(mul(R(p.tail), S(q2.ts)), Pv.tail));
    g.tail.setAttribute('transform', tail);
    g.rRoot.setAttribute('transform', css(mul(MIR, root))); g.rRoot.setAttribute('opacity', p.alpha.toFixed(3));
    g.rBody.setAttribute('transform', css(body)); g.rTail.setAttribute('transform', tail);
    const head = mul(un(Pv.headscale), mul(T(0, p.headDY), mul(about(R(p.head), Pv.head), about(S(q2.hs), Pv.headscale))));
    g.head.setAttribute('transform', css(head));
    const jaw = about(R(p.jaw), Pv.jaw);
    g.jaw.setAttribute('transform', css(jaw));
    g.antler.setAttribute('transform', css(about(S(q2.as), Pv.antler)));
    g.eye.setAttribute('opacity', p.eye.toFixed(3));
    // the deeper-blue twins and the white glow twins are only drawn while they show (they cost a draw each)
    const tint = q2.tint.toFixed(3), glow = st.glow.toFixed(3);
    if (tint !== g.tint) {
      for (const d of g.deep) { d.setAttribute('opacity', tint); d.setAttribute('display', +tint > 0 ? 'inline' : 'none'); }
      g.tint = tint;
    }
    if (glow !== g.glowAt) {
      for (const d of g.glows) { d.setAttribute('opacity', glow); d.setAttribute('display', +glow > 0 ? 'inline' : 'none'); }
      g.glowAt = glow;
    }
    // the inside of the mouth: between the upper lip line and the jaw's (rotated) top edge
    const line = r.mouth_line, low = line.map(c => at(jaw, c)).reverse();
    const a = line[0], b = low[low.length - 1], gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const lips = [(a[0] + b[0]) / 2 + 0.45 * gap, (a[1] + b[1]) / 2];
    g.maw.setAttribute('d', p.jaw < -0.3 ? 'M' + line.concat(low, [lips]).map(c => c[0].toFixed(1) + ' ' + c[1].toFixed(1)).join(' L') + ' Z' : '');
    M.root = root; M.body = mul(root, body); M.head = mul(M.body, head);
    // her shadows: a dark one where her feet touch, and a long soft one cast away from the moonlight.
    // When she hops up they shrink, fade, and the cast one slides further from her.
    const w = (r.bbox[2] - r.bbox[0]) * ks, up = clamp(1 - p.hop / 150, 0.35, 1), al = p.alpha * Math.min(1, p.pop);
    const wt = wetness(ax);   // in the water her shadow is weaker (the water reflects; the shadow falls on the bottom)
    parts.shadow.setAttribute('cx', (ax - 0.1 * w).toFixed(1));
    parts.shadow.setAttribute('rx', (0.26 * w * (0.6 + 0.4 * up)).toFixed(1));
    parts.shadow.setAttribute('ry', ((0.03 * w + 3) * (0.6 + 0.4 * up)).toFixed(1));
    parts.shadow.setAttribute('opacity', ((0.85 - 0.3 * wt) * al * up).toFixed(3));
    parts.cast.setAttribute('cx', (ax - 0.45 * w - 0.5 * p.hop).toFixed(1));
    parts.cast.setAttribute('rx', (0.5 * w).toFixed(1));
    parts.cast.setAttribute('ry', (0.045 * w + 5).toFixed(1));
    parts.cast.setAttribute('opacity', ((0.5 - 0.12 * wt) * al * up).toFixed(3));
    // her toes are under the water only while her feet are down in it
    if (g.wet) g.wet.setAttribute('opacity', (wt * clamp(1 - p.hop / 3) * p.alpha).toFixed(3));
  }

  function setAge(i, nv) {
    ages.forEach((g, k) => { const d = k === i ? 'inline' : 'none'; g.root.setAttribute('display', d); g.rRoot.setAttribute('display', d); });
    const changed = st.age !== i;
    st.age = i; st.nv = nv;
    if (changed && onAge) onAge(i);
  }
  // the middle of her body and her height, in cave space (for the swirl and the sparkles)
  function heart(i = st.age, nv = st.nv) {
    const r = rigs[i], ks = sizeOf(i, nv), cx = (r.bbox[0] + r.bbox[2]) / 2, cy = (r.bbox[1] + r.bbox[3]) / 2 + 60;
    return [anchorOf(i, nv) + st.axOff + (r.feet[0] - cx) * ks, FLOOR - (r.feet[1] - cy) * ks];
  }
  function height() { const r = rigs[st.age]; return (r.bbox[3] - r.bbox[1]) * sizeOf(st.age, st.nv); }
  const sizeK = () => Math.sqrt(sizeOf(st.age, st.nv) / 0.34);   // effects scale with her

  // ---- little effects drawn in cave space (or inside one of her parts, so they ride with it) ----
  function spawn(node, life, step, parent) { sprites.push({ node, t0: clock, life, step }); (parent || parts.fx).appendChild(node); }
  function tickSprites() {
    for (let i = sprites.length - 1; i >= 0; i--) {
      const s = sprites[i], u = (clock - s.t0) / s.life;
      if (u >= 1) { s.node.remove(); sprites.splice(i, 1); if (s.done) s.done(); continue; }
      s.step(u, s.node);
    }
  }
  function mist(n = 3, big = 1) {
    if (st.age < 0 || !M.head) return;
    const [x, y] = at(M.head, rigs[st.age].marks.snout);
    const k = sizeK();
    for (let i = 0; i < n; i++) after(i * 0.14, () => {
      const c = el('circle', { cx: x, cy: y, r: 4, fill: url('puff') });
      const vx = rand(26, 46) * k * big, vy = rand(-16, -6) * k, r1 = rand(18, 30) * k * big;
      spawn(c, 1.7, (u, nd) => {
        nd.setAttribute('cx', (x + vx * u * 1.7).toFixed(1));
        nd.setAttribute('cy', (y + vy * u * 1.7).toFixed(1));
        nd.setAttribute('r', lerp(4, r1, easeOut(u)).toFixed(1));
        nd.setAttribute('opacity', (0.5 * (1 - u) * Math.min(1, u * 6)).toFixed(3));
      });
    });
  }
  function sparkle(x, y, n, speed, life) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3), v = speed * rand(0.6, 1.2), s0 = rand(0.6, 1.3), spin = rand(-200, 200);
      const s = el('path', { d: STAR, fill: '#e9fbff' });
      spawn(s, life, (u, nd) => {
        const d = v * easeOut(u);
        nd.setAttribute('transform', `translate(${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d + 30 * u * u).toFixed(1)}) rotate(${(spin * u).toFixed(1)}) scale(${(s0 * (1 - u * 0.6)).toFixed(3)})`);
        nd.setAttribute('opacity', (1 - u).toFixed(3));
      });
    }
  }
  // a glint on her scales; more of them the further through the round she is
  function twinkle() {
    if (st.age < 0 || !st.hatched) return;
    const r = rigs[st.age], g = ages[st.age];
    const where = Math.random() < 0.6 ? 'base' : Math.random() < 0.6 ? 'wing' : 'head';
    const pts = r.spark[where]; if (!pts || !pts.length) return;
    const [x, y] = pts[Math.floor(Math.random() * pts.length)];
    const sz = 9 / AGES[st.age].ks, spin = rand(-90, 90);
    const s = el('path', { d: STAR, fill: '#ffffff' });
    spawn(s, 0.9, (u, nd) => {
      const k = Math.sin(Math.PI * u);
      nd.setAttribute('transform', `translate(${x} ${y}) rotate(${(spin * u).toFixed(1)}) scale(${(sz / 7 * k).toFixed(3)})`);
      nd.setAttribute('opacity', (0.95 * k).toFixed(3));
    }, where === 'base' ? g.sparkBase : where === 'wing' ? g.sparkWing : g.sparkHead);
  }

  // ---- the floor: ripples and splashes in the puddle, dust on the rock ----
  function ripples(x, y, k, n = 3, r0 = 8) {
    for (let j = 0; j < n; j++) after(j * 0.16, () => {
      const e = el('ellipse', { cx: x, cy: y + 2, rx: r0, ry: r0 * 0.17, fill: 'none', stroke: '#cdf3ff', 'stroke-width': 2 });
      const r1 = r0 + rand(70, 100) * k * (1 - j * 0.15);
      spawn(e, 1.3, (u, nd) => {
        const rx = lerp(r0, r1, easeOut(u));
        nd.setAttribute('rx', rx.toFixed(1)); nd.setAttribute('ry', (rx * 0.17).toFixed(1));
        nd.setAttribute('stroke-width', (2.2 * (1 - u) + 0.4).toFixed(2));
        nd.setAttribute('opacity', (0.7 * (1 - u)).toFixed(3));
      }, parts.floorFx);
    });
  }
  function droplets(x, y, k, n) {
    for (let j = 0; j < n; j++) {
      const vx = (Math.random() < 0.5 ? -1 : 1) * rand(30, 150) * k, vy = -rand(140, 290) * Math.sqrt(k), r0 = rand(1.6, 3.4) * Math.sqrt(k);
      const life = -2 * vy / 900, x1 = x + vx * life;   // up and back down to the water
      const c = el('circle', { cx: x, cy: y, r: r0, fill: '#dff7ff' });
      spawn(c, life, (u, nd) => {
        const t = u * life;
        nd.setAttribute('cx', (x + vx * t).toFixed(1)); nd.setAttribute('cy', (y + vy * t + 450 * t * t).toFixed(1));
        nd.setAttribute('opacity', (0.9 * (1 - 0.5 * u)).toFixed(3));
      });
      sprites[sprites.length - 1].done = () => { if (wet(x1)) ripples(x1, y + rand(-2, 6), 0.12, 1, 2); };
    }
  }
  function dust(x, y, k, n) {
    for (let j = 0; j < n; j++) {
      const dir = j % 2 ? 1 : -1, vx = dir * rand(25, 80) * k, rise = rand(8, 26) * k, r1 = rand(14, 30) * k;
      const c = el('circle', { cx: x, cy: y, r: 3, fill: url('dust') });
      spawn(c, rand(0.8, 1.2), (u, nd) => {
        nd.setAttribute('cx', (x + vx * easeOut(u)).toFixed(1)); nd.setAttribute('cy', (y - 4 - rise * easeOut(u)).toFixed(1));
        nd.setAttribute('r', lerp(4, r1, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (0.55 * (1 - u) * Math.min(1, u * 8)).toFixed(3));
      });
    }
  }
  // something lands on the floor at x: a splash in the puddle, a puff of dust on the rock (power 0..1.2)
  function touch(x, k, power) {
    if (wet(x) && frozen()) { if (power > 0.3) sparkle(x, FLOOR - 2, Math.round(2 + 4 * power), 40 * k, 0.45); return; }   // on the ice
    if (wet(x)) { ripples(x, FLOOR, k * power, power > 0.5 ? 3 : 1); if (power > 0.5) droplets(x, FLOOR, k * power, Math.round(5 + 7 * power)); }
    else if (power > 0.3) dust(x, FLOOR, k * power, Math.round(3 + 5 * power));
  }
  // she lands: one splash (or dust) under each back foot
  function land(power = 1) {
    if (st.age < 0) return;
    const x = feetX(), k = sizeK(), w = (rigs[st.age].bbox[2] - rigs[st.age].bbox[0]) * sizeOf(st.age, st.nv);
    if (power > 0.5) { touch(x - 0.07 * w, k, power * 0.8); touch(x + 0.06 * w, k, power * 0.8); }
    else touch(x, k, power);
  }

  // ---- the egg: three right answers ----
  function crack(k) {
    st.stage = k;
    const target = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]][k], innerT = [0, 0.2, 0.42, 0.8][k];
    const from = st.overlay.slice(), innerFrom = st.inner;
    play(k === 3 ? 0.25 : 0.6, u => { st.overlay = from.map((v, i) => lerp(v, target[i], u)); st.inner = lerp(innerFrom, innerT, u); });
    const amp = [0, 4, 6, 7][k] * calm, dur = k === 3 ? 0.6 : 0.7;
    play(dur, (u, p) => { p.eggRot += amp * Math.exp(-3 * u) * Math.sin(u * dur * 2 * Math.PI * 7); });
    sparkle(EGG_MID[0], EGG_MID[1] - 150, 6 + k * 3, 120, 0.8);
    after(0.12, () => ripples(NEST + 8, FLOOR + 3, 0.5 + 0.15 * k, 2, 112));   // the rocking egg ripples the water
  }

  function hatch() {
    crack(3);
    after(0.6, burst);
  }

  function burst() {
    st.hatched = true;
    setAge(0, 3);
    parts.shell.setAttribute('display', 'none'); parts.shellR.setAttribute('display', 'none');
    const [cx, cy] = [128, 200];
    parts.pieces.forEach(p2 => {
      const dx = p2.cx - cx, dy = p2.cy - cy, len = Math.hypot(dx, dy) || 1;
      const low = p2.cy > 270;
      const speed = (low ? rand(80, 150) : rand(260, 460)) * calm;
      // each bit lands on the floor a little nearer or further from us, then splashes (or puffs dust) and fades
      p2.s = { x: 0, y: 0, vx: dx / len * speed, vy: dy / len * speed - (low ? 60 : 240) * calm, r: 0, vr: rand(-420, 420) * calm, t0: clock, low, floor: FLOOR + rand(-4, 24) };
      p2.g.removeAttribute('display');
      p2.g.setAttribute('opacity', 1);
    });
    const fl = el('circle', { cx: EGG_MID[0], cy: EGG_MID[1], r: 20, fill: url('flash') });
    spawn(fl, 0.5, (u, n) => { n.setAttribute('r', lerp(30, 300, easeOut(u)).toFixed(1)); n.setAttribute('opacity', (1 - u).toFixed(3)); });
    snowRing(EGG_MID[0], EGG_MID[1], 26, 60, 260, 1.3);
    sparkle(EGG_MID[0], EGG_MID[1], 14, 230, 1.0);
    play(0.8, (u, p) => {
      const s = u < 0.45 ? lerp(0.3, 1.08, easeOut(u / 0.45)) : u < 0.7 ? lerp(1.08, 0.97, (u - 0.45) / 0.25) : lerp(0.97, 1, (u - 0.7) / 0.3);
      p.pop = s;
      p.hop = 30 * Math.sin(Math.PI * clamp(u / 0.62)) * calm;
      const ld = Math.max(0, 1 - Math.abs(u - 0.68) / 0.14);
      p.sy *= 1 - 0.06 * ld; p.sx *= 1 + 0.04 * ld;
      p.alpha = clamp(u / 0.12);
    });
    after(0.5, () => land(1.1));
    after(1.0, () => blink(0.16));
    after(1.3, () => blink(0.16));
    after(1.7, () => mist());
    st.nextBlink = clock + 4; st.nextFlick = clock + 3; st.nextSettle = clock + 6;
  }

  function snowRing(x, y, n, r0, grw, life) {
    for (let i = 0; i < n; i++) {
      const a0 = rand(0, Math.PI * 2), w = rand(3, 5.5), ra = r0 * rand(0.4, 1), gr = grw * rand(0.7, 1.1), rise = rand(40, 110), sz = rand(2.5, 6);
      const c = el('circle', { r: sz, fill: '#e6faff' });
      spawn(c, life, (u, nd) => {
        const a = a0 + w * u * life, rr = ra + gr * easeOut(u);
        nd.setAttribute('cx', (x + Math.cos(a) * rr).toFixed(1));
        nd.setAttribute('cy', (y + Math.sin(a) * rr * 0.55 - rise * u).toFixed(1));
        nd.setAttribute('opacity', (0.95 * (1 - u)).toFixed(3));
      });
    }
  }

  function tickShards(dt) {
    if (!st.hatched) return;
    for (const p2 of parts.pieces) {
      const s = p2.s; if (!s || s.done) continue;
      if (!s.landed) {
        s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
        const X = EGG[4] + (p2.cx + s.x) * ES, Y = EGG[5] + (p2.cy + s.y) * ES;
        if (s.vy > 0 && Y >= s.floor) { s.landed = clock; touch(X, 0.45, s.low ? 0.45 : 0.7); }
      }
      const fade = s.landed ? clamp(1 - (clock - s.landed) / 0.45) : clamp(1 - (clock - s.t0 - 2) / 0.4);
      p2.g.setAttribute('opacity', fade.toFixed(3));
      p2.g.setAttribute('transform', css(mul(T(s.x, s.y), about(R(s.r), [p2.cx, p2.cy]))));
      if (fade <= 0) { s.done = true; p2.g.setAttribute('display', 'none'); }
    }
  }

  // ---- her moves ----
  function blink(d) { play(d, (u, p) => { p.eye = Math.max(p.eye, clamp(Math.min(u, 1 - u) * 8)); }); }
  function flap(times = 2, amp = 22) {
    play(0.55 * times, (u, p) => { p.wing += -amp * calm * (0.5 - 0.5 * Math.cos(2 * Math.PI * times * u)) * (1 - 0.25 * u); });
  }
  function flick() { play(1.4, (u, p) => { p.tail += 9 * calm * Math.exp(-3.5 * u) * Math.sin(u * 2 * Math.PI * 1.6); }); }
  function settle() { play(0.9, (u, p) => { p.wing += -10 * calm * Math.sin(Math.PI * u) ** 2; }); }

  // the number she eats: it leaves the game's answer bubble (from, cave px) and flies into her mouth, which it
  // follows every frame (her head moves); r0 = the bubble's radius in cave px. Returns the flight time.
  const FLY = 0.8;
  function flyNumber(label, from, target, r0) {
    const g = el('g', {});
    el('circle', { r: r0 * 1.35, fill: url('halo') }, g);
    el('circle', { r: r0, fill: url('ball') }, g);
    const tx = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': r0 * (String(label).length >= 3 ? 0.8 : 1.05), 'font-weight': 900,
      'font-family': 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', fill: '#ffffff', stroke: '#0b2a4a', 'stroke-width': r0 * 0.09,
      'paint-order': 'stroke', 'stroke-linejoin': 'round' }, g);
    tx.textContent = label;
    const start = from || [vb[0] + vb[2] + 70, 300];
    spawn(g, FLY + 0.12, (u, node) => {
      const tt = u * (FLY + 0.12), v = clamp(tt / FLY), end = target();
      const dist = Math.hypot(end[0] - start[0], end[1] - start[1]);
      const ctrl = [(start[0] + end[0]) / 2, Math.min(start[1], end[1]) - 0.22 * dist];   // a little toss, up and over
      const x = (1 - v) ** 2 * start[0] + 2 * (1 - v) * v * ctrl[0] + v * v * end[0];
      const y = (1 - v) ** 2 * start[1] + 2 * (1 - v) * v * ctrl[1] + v * v * end[1];
      const s = tt < FLY ? lerp(1, 0.32, easeIn(v)) : lerp(0.32, 0, clamp((tt - FLY) / 0.1));
      node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})`);
    }, parts.topFx);
    return FLY;
  }
  const mouthAt = () => (st.age >= 0 && M.head ? at(M.head, rigs[st.age].marks.mouth) : EGG_MID);

  function chomp(label, from, r0) {
    const J = AGES[st.age].jaw, mouth = rigs[st.age].marks.mouth;
    flyNumber(label, from, mouthAt, r0);
    play(1.5, (u, p) => {
      const t = u * 1.5;
      let jaw = 0, head = 0;
      if (t < 0.36) { jaw = 0; head = 0; }
      else if (t < 0.62) { const v = easeOut((t - 0.36) / 0.26); jaw = J * v; head = 5 * v; }
      else if (t < 0.8) { jaw = J + 0.8 * Math.sin(t * 60); head = 5; }
      else if (t < 0.88) { const v = (t - 0.8) / 0.08; jaw = lerp(J, 1.5, v); head = lerp(5, -3, v); }
      else { const v = clamp((t - 0.88) / 0.42); jaw = 1.5 * (1 - v); head = -3 * Math.exp(-4 * v) * Math.cos(v * 8); }
      p.jaw += jaw; p.head += head * calm;
      if (t > 0.8 && t < 1.1) p.eye = Math.max(p.eye, clamp(Math.min(t - 0.8, 1.1 - t) * 20));
      if (t > 0.8 && t < 1.15) { const k = Math.sin(Math.PI * (t - 0.8) / 0.35); p.sy *= 1 - 0.035 * k * calm; p.sx *= 1 + 0.02 * k * calm; }
    });
    after(0.8, () => { const m = at(M.head, mouth); sparkle(m[0], m[1], 10, 70, 0.6); });
    after(0.9, () => land(0.3));   // the gulp: her feet shift in the water
    after(1.05, () => flap(2));
  }

  // she grows a little: a happy hop while every part eases to the next answer's size (with a small overshoot)
  function growTo(n1) {
    const n0 = st.nv;
    play(0.8, u => { st.nv = lerp(n0, n1, back(u)); }, () => { st.nv = n1; });
    play(0.6, (u, p) => {
      p.hop += 26 * Math.sin(Math.PI * clamp(u / 0.8)) * calm;
      p.pop *= 1 + 0.045 * Math.sin(Math.PI * clamp(u / 0.75)) * calm;
      const ld = Math.max(0, 1 - Math.abs(u - 0.82) / 0.14);
      p.sy *= 1 - 0.05 * ld; p.sx *= 1 + 0.035 * ld;
    });
    after(0.48, () => land(1));
    after(0.3, () => { const [x, y] = heart(); sparkle(x, y - height() * 0.1, 12, height() * 0.55, 0.9); });
    after(0.9, () => mist());
  }

  // the frost swirl: snow wraps around her, she grows to this answer while she glows white, and comes out as the
  // next age at exactly the same size
  function swirl(ni, n) {
    const [x, y] = heart(), h = height();
    for (let i = 0; i < 120; i++) {
      const a0 = rand(0, Math.PI * 2), w = rand(5, 8) * (Math.random() < 0.5 ? 1 : 1.15), r0 = h * rand(0.45, 0.8), sz = rand(3, 8), rise = rand(-0.3, 0.35) * h, life = 2.1;
      const c = Math.random() < 0.25 ? el('path', { d: STAR, fill: '#f4fdff' }) : el('circle', { r: sz, fill: '#e6faff' });
      spawn(c, life, (u, nd) => {
        const t = u * life;
        const rr = t < 0.95 ? lerp(r0, r0 * 0.42, easeIn(t / 0.95)) : lerp(r0 * 0.42, r0 * 2.1, easeOut((t - 0.95) / 1.15));
        const a = a0 + w * t + 3 * easeIn(clamp(t / 0.95));
        const yy = y + Math.sin(a) * rr * 0.5 + rise * Math.sin(Math.PI * u) - 0.15 * h * u;
        const op = t < 0.25 ? t / 0.25 : t < 0.95 ? 1 : 1 - (t - 0.95) / 1.15;
        if (c.tagName === 'path') nd.setAttribute('transform', `translate(${(x + Math.cos(a) * rr).toFixed(1)} ${yy.toFixed(1)}) rotate(${(a * 60).toFixed(0)}) scale(${(sz / 5).toFixed(2)})`);
        else { nd.setAttribute('cx', (x + Math.cos(a) * rr).toFixed(1)); nd.setAttribute('cy', yy.toFixed(1)); }
        nd.setAttribute('opacity', (0.95 * clamp(op)).toFixed(3));
      });
    }
    const n0 = st.nv;
    play(0.95, u => { st.glow = easeIn(u); st.nv = lerp(n0, n, easeOut(u)); });
    play(0.95, (u, p) => { p.wing += -6 * Math.sin(Math.PI * u) * calm; p.head += 3 * Math.sin(Math.PI * u) * calm; });
    after(0.95, () => {
      const first = st.age === 0, ax0 = anchorOf(st.age, n);
      setAge(ni, n); st.glow = 1;
      marks.crystals.forEach(meltCrystals); marks.crystals.length = 0;   // she comes out bigger: the ice ring melts
      // if the new painting stands a little further along, she slides there gently under the flash
      const off = ax0 - anchorOf(ni, n); st.axOff = off;
      play(0.8, u => { st.axOff = off * (1 - easeOut(u)); });
      const [fx, fy] = heart(), H = height();
      const fl = el('circle', { cx: fx, cy: fy, r: 20, fill: url('flash') });
      spawn(fl, 0.6, (u, nd) => { nd.setAttribute('r', lerp(40, H * 0.95, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (1 - u).toFixed(3)); });
      const ring = el('ellipse', { cx: anchorOf(ni, n) - 0.2 * H, cy: FLOOR + 4, rx: 30, ry: 6, fill: url('frost') });
      spawn(ring, 1.1, (u, nd) => { nd.setAttribute('rx', lerp(60, H * 1.0, easeOut(u)).toFixed(1)); nd.setAttribute('ry', lerp(10, H * 0.13, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (0.95 * (1 - u)).toFixed(3)); });
      sparkle(fx, fy, 18, H * 0.75, 1.1);
      land(0.9);
      if (first) {   // the snowy nest blows away with her first swirl
        play(0.7, u => { st.nest = 1 - easeOut(u); });
        snowRing(NEST, FLOOR - 40, 22, 30, 200, 1.1);
      }
      play(0.9, u => { st.glow = 1 - easeOut(u); });
      play(0.75, (u, p) => { p.pop *= u < 0.4 ? lerp(0.9, 1.05, easeOut(u / 0.4)) : lerp(1.05, 1, (u - 0.4) / 0.6); });
      after(0.85, roar);
    });
  }

  function roar() {
    if (st.age < 0) return;
    const J = AGES[st.age].jaw * 1.15;
    play(1.0, (u, p) => {
      const t = u * 1.0, open = t < 0.15 ? easeOut(t / 0.15) : t < 0.7 ? 1 : 1 - easeOut((t - 0.7) / 0.3);
      p.jaw += J * open; p.head += 6 * open * calm; p.headDY -= 4 * open;
    });
    flap(3, 26);
    after(0.15, () => mist(6, 1.6));
    after(0.2, () => { if (M.head) { const m = at(M.head, rigs[st.age].marks.snout); sparkle(m[0], m[1], 12, 110, 0.8); } });
    after(0.5, () => blink(0.18));
  }

  function celebrate() {
    after(0.2, roar);
    after(0.4, () => { const [x, y] = heart(); sparkle(x, y, 24, height() * 0.8, 1.3); snowRing(x, y, 30, 60, height() * 0.7, 1.4); });
  }

  // ---- her five powers (Ryan 12/24: "all the super powers seem to do the same thing ... they all leave ice
  // spikes"; the plan he and Iona said yes to 12/25). Each one comes from her, in the cave, with its own move, and
  // leaves its own mark: snowflakes resting on the rock, a ring of ice crystals, the puddle frozen over (it thaws),
  // snow settled over the cave, frost ferns + icicles. The marks stay for the round (or until a frost swirl / a thaw).
  const marks = { flakes: [], crystals: [], iceUntil: 0, ice: 0, snow: 0, zero: null };
  let shakeFx = null;
  const snoutAt = () => at(M.head, rigs[st.age].marks.snout);
  const bodyW = () => (rigs[st.age].bbox[2] - rigs[st.age].bbox[0]) * sizeOf(st.age, st.nv);
  const anim = (dur, fn, done) => play(dur, u => fn(u), done);   // an animation that is not part of her pose
  function shake(dur, amp) { if (calm === 1) shakeFx = { t0: clock, dur, amp }; }
  function frozen() { return marks.ice > 0.5; }
  // the part of the painting that shows (a tall phone shows dark cave below it, where the game's buttons are)
  function seen() { const x0 = Math.max(vb[0], 0), y0 = Math.max(vb[1], 0); return [x0, y0, Math.min(vb[0] + vb[2], 1600) - x0, Math.min(vb[1] + vb[3], 900) - y0]; }

  // ❄️ Snowflake: she lifts her nose and puffs; big snowflakes float out, drift down, melt in the water and settle
  // on the rock
  function powerSnowflake() {
    const J = AGES[st.age].jaw;
    play(1.4, (u, p) => {
      const t = u * 1.4, lift = t < 0.35 ? easeOut(t / 0.35) : t < 0.85 ? 1 : 1 - easeOut((t - 0.85) / 0.55);
      p.head += 7 * lift * calm; p.headDY -= 3 * lift;
      p.sy *= 1 + 0.03 * Math.sin(Math.PI * clamp(t / 0.4)) * calm;   // a breath in
      p.jaw += J * 0.5 * (t > 0.36 && t < 0.95 ? Math.sin(Math.PI * (t - 0.36) / 0.59) : 0);
    });
    after(0.25, () => flap(1, 12));
    after(0.42, () => {
      mist(4, 1.5);
      const [x, y] = snoutAt(), k = sizeK();
      for (let i = 0; i < 13; i++) after(i * 0.06, () => flake(x, y, k));
      sparkle(x, y, 8, 60 * k, 0.6);
    });
  }
  function flake(x0, y0, k) {
    const a = rand(-1.35, 0.35), sp = rand(140, 440) * k, tau = rand(0.45, 0.85);   // out forward in a wide fan, mostly up
    const vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
    const yLand = FLOOR + rand(-14, 50), s0 = rand(1.0, 2.0) * k * (0.9 + (yLand - FLOOR) / 170);   // nearer = bigger
    const fall = (yLand - y0 - vy * tau) / rand(2.2, 4.2), wind = rand(6, 30) * k, sway = rand(10, 24) * k, wf = rand(1.3, 2.3), ph = rand(0, 6.3), spin = rand(-80, 80);
    const X = t => x0 + vx * tau * (1 - Math.exp(-t / tau)) + wind * t + sway * (Math.sin(wf * t + ph) - Math.sin(ph));
    const Y = t => y0 + vy * tau * (1 - Math.exp(-t / tau)) + fall * t;
    let tl = 0.3; while (Y(tl) < yLand && tl < 8) tl += 0.02;
    const node = el('use', { href: `#${P}flakeG` });
    spawn(node, tl, (u, nd) => {
      const t = u * tl;
      nd.setAttribute('transform', `translate(${X(t).toFixed(1)} ${Y(t).toFixed(1)}) rotate(${(spin * t).toFixed(0)}) scale(${(s0 * Math.min(1, t * 5)).toFixed(3)})`);
    });
    sprites[sprites.length - 1].done = () => {
      const x = X(tl);
      if (inPuddle(x, yLand) && !frozen()) {   // in the water it melts: a tiny ring, and it is gone
        ripples(x, yLand, 0.1, 1, 3);
        const m = el('use', { href: `#${P}flakeG` });
        spawn(m, 0.7, (u, nd) => { nd.setAttribute('transform', `translate(${x.toFixed(1)} ${yLand.toFixed(1)}) scale(${(s0 * (1 - u)).toFixed(3)} ${(s0 * 0.42 * (1 - u)).toFixed(3)})`); nd.setAttribute('opacity', (0.9 * (1 - u)).toFixed(3)); });
      } else restFlake(x, yLand, s0, spin * tl);
    };
  }
  function restFlake(x, y, s, r) {   // lying flat on the floor (or the ice)
    const n = el('use', { href: `#${P}flakeG`, opacity: 0.85, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)} ${(s * 0.42).toFixed(3)}) rotate(${r.toFixed(0)})` }, parts.marksBack);
    marks.flakes.push(n);
    while (marks.flakes.length > 40) marks.flakes.shift().remove();
  }

  // 🧊 Ice Shard: she jumps and stomps; ice crystals burst up from the floor in a ring around her, and stay
  function powerShard() {
    const J = AGES[st.age].jaw;
    play(1.15, (u, p) => {
      const t = u * 1.15;
      const up = t < 0.14 ? 0 : t < 0.42 ? easeOut((t - 0.14) / 0.28) : t < 0.5 ? 1 - easeIn((t - 0.42) / 0.08) : 0;
      p.hop += 34 * up * calm; p.head += 5 * up * calm; p.wing += -26 * up * calm;
      const crouch = Math.max(0, 1 - Math.abs(t - 0.08) / 0.09), ld = Math.max(0, 1 - Math.abs(t - 0.54) / 0.1);
      p.sy *= 1 - (0.05 * crouch + 0.08 * ld) * calm; p.sx *= 1 + (0.03 * crouch + 0.05 * ld) * calm;
      p.jaw += J * 0.7 * Math.max(0, 1 - Math.abs(t - 0.62) / 0.26);   // a growl as she lands
    });
    after(0.5, () => {
      land(1.3); shake(0.35, 5);
      const x0 = feetX(), W0 = bodyW(), k = sizeK();
      const ring = el('ellipse', { cx: x0, cy: FLOOR + 3, rx: 10, ry: 2, fill: 'none', stroke: '#e6fbff', 'stroke-width': 3 });
      spawn(ring, 0.7, (u, nd) => { const r = lerp(20, 0.9 * W0 + 80, easeOut(u)); nd.setAttribute('rx', r.toFixed(1)); nd.setAttribute('ry', (r * 0.16).toFixed(1)); nd.setAttribute('stroke-width', (3.5 * (1 - u) + 0.5).toFixed(2)); nd.setAttribute('opacity', (0.9 * (1 - u)).toFixed(3)); }, parts.floorFx);
      // round her on the floor (a flat ring in perspective): not right in front of her feet, nor hidden behind her
      const set = [], rx = 0.5 * W0 + 34 * k, ry = 0.09 * W0 + 10 * k;
      const angles = [-160, -128, -100, -55, -22, 8, 32, 150, 178, 205].map(d => d + rand(-8, 8));
      angles.forEach((d, i) => after(0.03 + i * 0.045, () => {
        const a = d * Math.PI / 180, x = x0 + rx * Math.cos(a) + 0.1 * W0, y = FLOOR + ry * Math.sin(a) + 4;
        const near = clamp((y - FLOOR + ry) / (2 * ry));   // 0 at the back of the ring, 1 at the front
        set.push(crystal(x, y, (0.55 + 0.5 * near) * rand(0.8, 1.15) * (32 + 46 * k), Math.cos(a) * 14 + rand(-6, 6), near > 0.5));
      }));
      marks.crystals.push(set);
      while (marks.crystals.length > 2) meltCrystals(marks.crystals.shift());
    });
  }
  // one cluster of ice crystals standing on the floor at (x, y): it pops up, chips fly, and it stays (with its
  // reflection when it stands in the water)
  function crystal(x, y, h, lean, front) {
    const make = parent => {
      const g = el('g', {}, parent);
      const shards = [[0, 1, 0], [-0.34, 0.62, -24], [0.36, 0.7, 22], [0.14, 0.42, 40]];
      shards.forEach(([dx, hh, rr]) => {
        const H = h * hh * rand(0.85, 1.1), b = h * 0.15 * (0.7 + hh * 0.5), s = el('g', { transform: `translate(${(dx * h * 0.5).toFixed(1)} 0) rotate(${(rr + rand(-6, 6)).toFixed(1)})` }, g);
        el('path', { d: `M${-b} 0 L${(-b * 0.85).toFixed(1)} ${(-H * 0.74).toFixed(1)} L0 ${(-H).toFixed(1)} L${(b * 0.85).toFixed(1)} ${(-H * 0.7).toFixed(1)} L${b} 0 Z`, fill: url('ice'), stroke: '#e8fbff', 'stroke-width': 0.9, 'stroke-opacity': 0.8 }, s);
        el('path', { d: `M0 ${(-H).toFixed(1)} L${(b * 0.85).toFixed(1)} ${(-H * 0.7).toFixed(1)} L${b} 0 L${(b * 0.12).toFixed(1)} 0 Z`, fill: '#ffffff', opacity: 0.22 }, s);
        el('path', { d: `M${(-b * 0.45).toFixed(1)} ${(-H * 0.1).toFixed(1)} L${(-b * 0.25).toFixed(1)} ${(-H * 0.8).toFixed(1)}`, stroke: '#ffffff', 'stroke-width': 1.4, opacity: 0.8, 'stroke-linecap': 'round' }, s);
      });
      return g;
    };
    const holder = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${lean.toFixed(1)})` }, front ? parts.marksFront : parts.marksBack);
    const g = make(holder);
    let rg = null;
    if (inPuddle(x, y)) {
      const rh = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1 -1) rotate(${lean.toFixed(1)})` }, parts.reflectMarks);
      rg = make(rh); rg.holder = rh;
    }
    anim(0.42, u => {
      const sy = u < 0.6 ? lerp(0.05, 1.18, easeOut(u / 0.6)) : lerp(1.18, 1, (u - 0.6) / 0.4), sx = lerp(0.55, 1, easeOut(u));
      const tr = `scale(${sx.toFixed(3)} ${sy.toFixed(3)})`;
      g.setAttribute('transform', tr); if (rg) rg.setAttribute('transform', tr);
    });
    touch(x, 0.4 * sizeK(), 0.55);
    sparkle(x, y - h * 0.5, 4, h * 0.6, 0.5);
    return { holder, rh: rg && rg.holder };
  }
  function meltCrystals(set) {
    const nodes = set.flatMap(c => [c.holder, c.rh]).filter(Boolean);
    anim(0.9, u => nodes.forEach(n => n.setAttribute('opacity', (1 - u).toFixed(3))), () => nodes.forEach(n => n.remove()));
  }

  // 🌬️ Freeze Breath: a deep breath in, then a stream of frost from her mouth down at the water: the puddle freezes
  // over with frost ferns like the ones on her egg, and thaws a while later
  function powerBreath() {
    const J = AGES[st.age].jaw;
    play(2.2, (u, p) => {
      const t = u * 2.2, inhale = t < 0.55 ? easeOut(t / 0.55) : 1 - easeOut(clamp((t - 0.55) / 0.2));
      const blow = t < 0.6 ? 0 : t < 0.75 ? easeOut((t - 0.6) / 0.15) : t < 1.75 ? 1 : 1 - easeOut((t - 1.75) / 0.45);
      p.head += (5 * inhale - 9 * blow) * calm; p.headDY -= 3 * inhale;
      p.sy *= 1 + 0.04 * inhale * calm; p.sx *= 1 + 0.02 * inhale * calm;
      p.wing += -10 * inhale * calm;
      p.jaw += J * 1.1 * blow;
    });
    after(0.1, () => { const [x, y] = snoutAt(); sparkle(x + 60 * sizeK(), y - 20, 8, -50, 0.5); });   // the cold gathers
    let target = null;
    after(0.62, () => {
      const W0 = bodyW();
      target = [Math.min(feetX() + clamp(0.3 * W0, 60, 150), 700), FLOOR + 8];
      const t0 = clock;
      const tick = () => {   // the stream: puffs and glints from her mouth toward the water, for 1.1 s
        if (clock - t0 > 1.1 || st.age < 0) return;
        const [sx, sy] = snoutAt(), dx = target[0] - sx, dy = target[1] - sy, len = Math.hypot(dx, dy), k = sizeK();
        for (let j = 0; j < 2; j++) {
          const a = Math.atan2(dy, dx) + rand(-0.17, 0.17), sp = len / rand(0.38, 0.5), life = len / sp * rand(1.05, 1.3);
          const c = el('circle', { cx: sx, cy: sy, r: 5, fill: url('puff') });
          spawn(c, life, (u, nd) => {
            const d = sp * u * life;
            nd.setAttribute('cx', (sx + Math.cos(a) * d).toFixed(1)); nd.setAttribute('cy', (sy + Math.sin(a) * d).toFixed(1));
            nd.setAttribute('r', lerp(5, 34 * k, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (0.8 * (1 - u * u)).toFixed(3));
          });
        }
        if (Math.random() < 0.6) sparkle(sx, sy, 1, len * 0.9, 0.5);
        after(0.03, tick);
      };
      tick();
      after(0.36, () => freeze(target));
    });
  }
  function freeze(at0) {
    const ice = parts.ice;
    ice.removeAttribute('display'); ice.setAttribute('opacity', 1);
    parts.iceReveal.setAttribute('cx', at0[0]); parts.iceReveal.setAttribute('cy', at0[1]);
    parts.icePatch.setAttribute('transform', `translate(${at0[0]} ${at0[1]})`);
    parts.iceInner.setAttribute('clip-path', url('iceReveal'));
    marks.ice = 1; marks.iceUntil = clock + 26;
    anim(1.4, u => {
      parts.iceReveal.setAttribute('r', (lerp(0, 460, easeOut(u))).toFixed(1));
      parts.icePatch.setAttribute('opacity', easeOut(u).toFixed(3));
      parts.icePatch.firstChild.setAttribute('transform', `scale(${lerp(0.3, 1, easeOut(u)).toFixed(3)})`);
    }, () => parts.iceInner.removeAttribute('clip-path'));
    ripples(at0[0], at0[1], 0.6, 2, 20);
    sparkle(at0[0], at0[1] - 10, 14, 120, 0.9);
    shake(0.2, 2);
  }
  function thaw() {
    marks.iceUntil = 0;
    anim(4, u => { marks.ice = 1 - u; parts.ice.setAttribute('opacity', (1 - easeIn(u)).toFixed(3)); },
      () => { marks.ice = 0; parts.ice.setAttribute('display', 'none'); });
    for (let j = 0; j < 6; j++) after(0.4 + j * 0.5, () => ripples(rand(440, 660), FLOOR + rand(0, 50), 0.15, 1, 3));
  }

  // 🌨️ Blizzard: she spreads her wings and beats them hard; snow streams across the whole cave and settles
  function powerBlizzard() {
    const J = AGES[st.age].jaw;
    play(2.6, (u, p) => {
      const e = Math.sin(Math.PI * u);
      p.wing += -14 * e * calm; p.head += -3 * e * calm; p.jaw += J * 0.45 * e; p.sx *= 1 + 0.012 * e;
    });
    flap(4, 34);
    for (let b = 0; b < 4; b++) after(0.2 + b * 0.55, () => gust(b));
    const [vx, vy, vw, vh] = seen(), haze = el('rect', { x: vx, y: vy, width: vw, height: vh, fill: '#e2f7ff', opacity: 0 });
    spawn(haze, 2.8, (u, nd) => nd.setAttribute('opacity', (0.07 * Math.sin(Math.PI * u)).toFixed(3)));
    after(1.0, () => {
      parts.snow.removeAttribute('display');
      const s0 = marks.snow;
      anim(2.6, u => { marks.snow = lerp(s0, 1, easeIn(u)); parts.snow.setAttribute('opacity', marks.snow.toFixed(3)); });
    });
    after(1.8, () => snowfall(4));   // it keeps snowing a little while the snow settles (Iona 12/25: more snow)
  }
  function gust(b) {
    const [x0, y0, w, h] = seen(), [hx, hy] = heart(), H = height();
    for (let i = 0; i < 62; i++) {
      const near = Math.random(), sz = lerp(1.2, 4.4, near * near), sp = lerp(420, 1000, near) * (0.85 + 0.1 * b);
      const xs = Math.random() < 0.55 ? hx + rand(-0.4, 0.1) * H : x0 - rand(10, 0.3 * w);
      const ys = Math.random() < 0.55 ? hy + rand(-0.6, 0.45) * H : rand(y0 + 0.05 * h, y0 + 0.97 * h);
      const amp = rand(10, 40), f = rand(2, 5), ph = rand(0, 6.3), drop = clamp(rand(-30, 70), y0 - ys + 40, y0 + h - ys - 40);
      const life = (x0 + w + 60 - xs) / sp, len = Math.max(4, sp * 0.028 * (0.4 + near));
      const dot = Math.random() < 0.45, L2 = dot ? 0.01 : len;   // flakes tumbling in it, and streaks of driven snow
      const node = el('line', { x1: -L2 / 2, y1: 0, x2: L2 / 2, y2: 0, stroke: '#f2fbff', 'stroke-width': dot ? sz * 1.5 : sz, 'stroke-linecap': 'round', opacity: lerp(dot ? 0.5 : 0.3, 0.9, near).toFixed(2) });
      after(rand(0, 0.35), () => spawn(node, life, (u, nd) => {
        const t = u * life, x = xs + sp * t, y = ys + amp * Math.sin(f * t + ph) + drop * u;
        const ang = Math.atan2(amp * f * Math.cos(f * t + ph) + drop / life, sp) * 57.3;
        nd.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
      }));
    }
  }

  // 💎 Absolute Zero: she rears up glowing white; a flash, the cave shakes, frost ferns race out over the floor
  // from her feet, icicles grow down from the ceiling and frost creeps in round the edges; then it snows
  function powerZero() {
    const J = AGES[st.age].jaw;
    play(3.4, (u, p) => {
      const t = u * 3.4, rear = t < 0.6 ? easeOut(t / 0.6) : t < 2.3 ? 1 : 1 - easeOut((t - 2.3) / 1.1);
      p.hop += 20 * rear * calm; p.head += 9 * rear * calm; p.headDY -= 6 * rear;
      p.wing += -32 * rear * calm; p.sy *= 1 + 0.03 * rear * calm;
      p.jaw += J * 1.25 * (t < 0.55 ? 0 : t < 0.7 ? (t - 0.55) / 0.15 : t < 2.0 ? 1 : 1 - clamp((t - 2.0) / 0.4)) ;
    });
    anim(1.6, u => { st.glow = 0.8 * (u < 0.35 ? easeOut(u / 0.35) : 1 - easeIn((u - 0.35) / 0.65)); });
    after(0.6, () => {
      const [hx, hy] = heart(), H = height(), x0 = feetX();
      const fl = el('circle', { cx: hx, cy: hy, r: 30, fill: url('flash') });
      spawn(fl, 0.8, (u, nd) => { nd.setAttribute('r', lerp(40, H * 1.8, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (1 - u).toFixed(3)); });
      [0, 0.18].forEach(d => after(d, () => {
        const ring = el('ellipse', { cx: x0, cy: FLOOR + 4, rx: 30, ry: 6, fill: 'none', stroke: '#eafcff', 'stroke-width': 4 });
        spawn(ring, 1.1, (u, nd) => { const r = lerp(30, 900, easeOut(u)); nd.setAttribute('rx', r.toFixed(1)); nd.setAttribute('ry', (r * 0.14).toFixed(1)); nd.setAttribute('opacity', (0.85 * (1 - u)).toFixed(3)); }, parts.floorFx);
      }));
      shake(0.6, 8); land(1.4);
      sparkle(hx, hy, 26, H, 1.3);
      zeroFrost(x0);
      after(0.25, icicles);
      after(0.9, () => snowfall(3.2));
    });
  }
  function zeroFrost(x0) {
    const z = marks.zero || (marks.zero = buildZero());
    z.g.removeAttribute('display');
    z.reveal.setAttribute('cx', NEST); z.reveal.setAttribute('cy', FLOOR);   // in the ferns' own frame (moved to her feet)
    z.ferns.setAttribute('clip-path', url('zeroReveal'));
    z.ferns.setAttribute('transform', `translate(${(x0 - NEST).toFixed(1)} 0)`);
    z.frame.setAttribute('opacity', 0);
    anim(1.8, u => {
      z.reveal.setAttribute('r', lerp(0, 1100, easeOut(u)).toFixed(1));
      z.frame.setAttribute('opacity', (0.85 * easeOut(clamp(u * 1.4))).toFixed(3));
    }, () => { z.ferns.removeAttribute('clip-path'); anim(1.2, u => z.frame.setAttribute('opacity', lerp(0.85, 0.6, u).toFixed(3))); });
    placeFrame();
  }
  function icicles() {
    const z = marks.zero;
    while (z.ice.firstChild) z.ice.firstChild.remove();
    z.top = Math.max(vb[1], 0);
    z.ice.setAttribute('transform', '');
    const n = 18, k = Math.min(vb[3], 900) / 620;
    for (let i = 0; i < n; i++) {
      const x = seen()[0] + (i + rand(0.2, 0.8)) / n * seen()[2], L = rand(36, 130) * k * (i % 3 === 1 ? 1.35 : 1), w = Math.max(7, L * rand(0.12, 0.18));
      const g = el('g', { transform: `translate(${x.toFixed(1)} ${(z.top - 2).toFixed(1)}) scale(1 0)` }, z.ice);
      el('path', { d: `M${(-w / 2).toFixed(1)} 0 L${(w / 2).toFixed(1)} 0 L${(w * 0.08).toFixed(1)} ${L.toFixed(1)} L${(-w * 0.05).toFixed(1)} ${(L * 0.96).toFixed(1)} Z`, fill: url('icicle'), stroke: '#effcff', 'stroke-width': 0.8, 'stroke-opacity': 0.7 }, g);
      el('path', { d: `M${(-w * 0.18).toFixed(1)} 2 L${(-w * 0.02).toFixed(1)} ${(L * 0.8).toFixed(1)}`, stroke: '#ffffff', 'stroke-width': 1.3, opacity: 0.75, 'stroke-linecap': 'round' }, g);
      const d = Math.abs(i - n / 2) / (n / 2);
      after(d * 0.5 + rand(0, 0.1), () => anim(0.55, u => g.setAttribute('transform', `translate(${x.toFixed(1)} ${(z.top - 2).toFixed(1)}) scale(1 ${back(u).toFixed(3)})`),
        () => { if (Math.random() < 0.5) sparkle(x, z.top + L, 3, 18, 0.6); }));
    }
  }
  function snowfall(dur) {
    const [x0, y0, w, h] = seen();
    for (let i = 0; i < 46; i++) after(rand(0, dur * 0.6), () => {
      const x = rand(x0, x0 + w), sz = rand(1.5, 3.8), sp = rand(50, 110), life = rand(2.5, 4), drift = rand(-30, 30);
      const c = el('circle', { r: sz, fill: '#f1fbff', opacity: 0.85 });
      const ys = y0 + rand(0, 0.4 * h), life2 = Math.min(life, (y0 + h - ys) / sp);
      spawn(c, life2, (u, nd) => { const t = u * life2; nd.setAttribute('transform', `translate(${(x + drift * u + 6 * Math.sin(t * 2.4)).toFixed(1)} ${(ys + sp * t).toFixed(1)})`); nd.setAttribute('opacity', (0.85 * Math.min(1, (1 - u) * 4)).toFixed(3)); });
    });
  }
  // the frame of frost round the edges of what shows, kept on the camera when the screen changes size
  function placeFrame() {
    const z = marks.zero; if (!z) return;
    const [x0, y0, w, h] = seen();
    z.frame.setAttribute('x', x0 - 4); z.frame.setAttribute('y', y0 - 4);
    z.frame.setAttribute('width', w + 8); z.frame.setAttribute('height', h + 8);
    if (z.top !== undefined) z.ice.setAttribute('transform', `translate(0 ${(Math.max(vb[1], 0) - z.top).toFixed(1)})`);
  }
  function buildZero() {
    const g = el('g', { display: 'none' }, parts.marksFront);
    // frost ferns over the floor, flattened into it, from the middle of the cave (moved under her feet each time)
    const rnd = seeded(20261225);
    let d = '';
    // (one level of side ferns: two levels drew ~13 000 segments every frame and cost a third of the frame rate)
    const seeds = [[200, 0.06], [160, -0.9], [-20, -2.6], [10, -0.25], [-160, 3.05], [-200, 2.6], [40, 0.5], [-60, 2.2], [120, 0.25], [-120, 2.85], [80, -0.5], [-90, -2.2], [0, 1.4], [30, 1.9]];
    seeds.forEach(([dx, a]) => { d += fern(rnd, NEST + dx * 0.3, FLOOR + 2, a, 240 + rnd() * 180, 1, 0.32); });
    const ferns = el('g', {}, g);
    el('path', { d, fill: 'none', stroke: '#9fdcff', 'stroke-width': 3.2, opacity: 0.35, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ferns);
    el('path', { d, fill: 'none', stroke: '#f5fdff', 'stroke-width': 1.3, opacity: 0.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ferns);
    const ice = el('g', {}, g);
    const frame = el('rect', { fill: url('frame'), opacity: 0 }, g);
    const reveal = parts.zeroReveal;
    return { g, ferns, ice, frame, reveal };
  }
  // a frost fern: a wandering stem with smaller ferns off both sides (depth levels), flat = squashed into the floor
  function fern(rnd, x, y, a, len, depth, flat) {
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`, px = x, py = y, ang = a;
    const n = 6, seg = len / n;
    const side = [];
    for (let i = 1; i <= n; i++) {
      ang += (rnd() - 0.5) * 0.35;
      px += Math.cos(ang) * seg; py += Math.sin(ang) * seg * flat;
      d += ` L${px.toFixed(1)} ${py.toFixed(1)}`;
      if (depth > 0 && i < n) side.push([px, py, ang, len * 0.42 * (1 - i / (n + 2))]);
    }
    side.forEach(([sx, sy, sa, sl]) => {
      d += fern(rnd, sx, sy, sa + 0.95 + (rnd() - 0.5) * 0.3, sl, depth - 1, flat);
      d += fern(rnd, sx, sy, sa - 0.95 + (rnd() - 0.5) * 0.3, sl, depth - 1, flat);
    });
    return ' ' + d;
  }
  function buildIce() {
    // the frozen puddle: pale ice over the water with frost ferns and two glints, revealed from where the breath
    // lands; plus a frosty patch on the floor right there
    const ice = el('g', { display: 'none' }, svg);
    const inner = el('g', {}, ice);
    const sheet = el('g', { 'clip-path': url('puddleClip') }, inner);
    el('path', { d: PUDDLE, fill: url('iceSheet'), stroke: '#eefcff', 'stroke-width': 2, 'stroke-opacity': 0.8 }, sheet);
    const rnd = seeded(1214);
    let d = '';
    for (let i = 0; i < 14; i++) d += fern(rnd, 320 + i * 28 + rnd() * 20, 778 + rnd() * 72, rnd() * 6.28, 60 + rnd() * 60, 1, 0.45);
    el('path', { d, fill: 'none', stroke: '#ffffff', 'stroke-width': 1.1, opacity: 0.8, 'stroke-linecap': 'round' }, sheet);
    el('path', { d: 'M470 800 L540 780 M560 830 L650 796 M380 850 L430 832', stroke: '#ffffff', 'stroke-width': 3, opacity: 0.45, 'stroke-linecap': 'round' }, sheet);
    const patch = el('g', { opacity: 0 }, ice);
    const pin = el('g', {}, patch);
    el('ellipse', { cx: 0, cy: 0, rx: 90, ry: 16, fill: url('frost') }, pin);
    let d2 = '';
    for (let i = 0; i < 6; i++) d2 += fern(rnd, 0, 0, i * 1.05 + rnd() * 0.4, 50 + rnd() * 30, 1, 0.22);
    el('path', { d: d2, fill: 'none', stroke: '#ffffff', 'stroke-width': 1, opacity: 0.75 }, pin);
    parts.ice = ice; parts.iceInner = inner; parts.icePatch = patch;
  }

  const POWERS = { snowflake: powerSnowflake, shard: powerShard, breath: powerBreath, blizzard: powerBlizzard, zero: powerZero };
  const POWER_T = { snowflake: 1.5, shard: 1.3, breath: 2.3, blizzard: 2.7, zero: 3.5 };   // seconds she is busy
  function clearMarks() {
    marks.flakes.forEach(n => n.remove()); marks.flakes.length = 0;
    marks.crystals.forEach(set => set.forEach(c => { c.holder.remove(); if (c.rh) c.rh.remove(); })); marks.crystals.length = 0;
    marks.ice = 0; marks.iceUntil = 0; if (parts.ice) parts.ice.setAttribute('display', 'none');
    marks.snow = 0; if (parts.snow) { parts.snow.setAttribute('display', 'none'); parts.snow.setAttribute('opacity', 0); }
    if (marks.zero) { marks.zero.g.setAttribute('display', 'none'); while (marks.zero.ice.firstChild) marks.zero.ice.firstChild.remove(); }
    shakeFx = null;
  }

  // ---- right answers: each job eats one number, then she grows to answer n (n can jump by 2 with a power boost) ----
  function busyFor(s) {
    st.busy = true;
    after(s, () => { st.busy = false; pump(); });
  }
  function pump() {
    if (st.busy || !jobs.length || !rigs.length || dead) return;
    run(jobs.shift());
  }
  function run({ n, label, from, r0, power }) {
    if (power) { if (st.hatched && st.age >= 0 && POWERS[power]) { POWERS[power](); busyFor(POWER_T[power]); } else pump(); return; }
    const prev = st.n;
    if (n <= prev) {   // nothing new to grow into (the round is over): she still eats it
      if (st.hatched) { chomp(label, from, r0); busyFor(1.6); }
      return;
    }
    st.n = n;
    if (!st.hatched) {
      // into the egg: it cracks where the number lands, and the third one hatches her
      flyNumber(label, from, () => EGG_MID, r0);
      if (n < 3) { after(FLY, () => crack(n)); busyFor(FLY + 0.4); return; }
      after(FLY, hatch);
      busyFor(FLY + 2.0 + (n > 3 ? grows(3, n, FLY + 2.0) : 0));
      return;
    }
    chomp(label, from, r0);
    busyFor(GULP + grows(prev, n, GULP));
  }
  const GULP = 1.15, SWIRL = 2.9, GROW_T = 0.85;   // seconds: chomp to growing, one frost swirl, one grow
  // the way from answer a to answer b: a frost swirl into each new age on the way (at that age's first answer),
  // then growing the rest of the way. With a power boost one right answer can count twice.
  function steps(a, b) {
    const out = [];
    let n = a;
    while (n < b) {
      const i = ageFor(n), next = i < 3 ? SPANS[i + 1][0] : Infinity;
      if (b >= next) { out.push({ swirl: true, to: next, age: i + 1 }); n = next; }
      else { out.push({ swirl: false, to: b }); n = b; }
    }
    return out;
  }
  // schedule the way from a to b, starting t0 s from now; returns how long it takes
  function grows(a, b, t0) {
    let t = 0;
    steps(a, b).forEach((s, k) => {
      const start = t0 + t + (k === 0 && s.swirl ? 0.1 : 0);
      if (s.swirl) after(start, () => swirl(s.age, s.to)); else after(start, () => growTo(s.to));
      t += s.swirl ? SWIRL + 0.1 : GROW_T;
    });
    if (b >= 20 && a < 20) after(t0 + t + 0.6, celebrate);
    return t;
  }

  // ---- the loop ----
  function frame(now) {
    if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000) * speed; last = now;
    clock += dt;
    if (shakeFx) {
      const u = (clock - shakeFx.t0) / shakeFx.dur, a = shakeFx.amp * (1 - u);
      if (u >= 1) { shakeFx = null; showView(0, 0); } else showView(a * Math.sin(clock * 95), 0.7 * a * Math.sin(clock * 71 + 1));
    }
    if (marks.iceUntil && clock > marks.iceUntil) thaw();
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= clock) { const t = timers.splice(i, 1)[0]; t.fn(); }
    if (st.hatched) {
      if (clock > st.nextBlink) { blink(0.16); if (Math.random() < 0.25) after(0.28, () => blink(0.14)); st.nextBlink = clock + rand(2.6, 5.5); }
      if (clock > st.nextFlick) { flick(); st.nextFlick = clock + rand(4, 7.5); }
      if (clock > st.nextSettle) { settle(); st.nextSettle = clock + rand(6, 10); }
      if (clock > st.nextTwinkle) { twinkle(); st.nextTwinkle = clock + 1 / (0.5 + 2.5 * clamp((st.nv - 3) / 17)); }
      const b = Math.sin(2 * Math.PI * clock / AGES[Math.max(0, st.age)].breath);
      if (st.lastB > 0 && b <= 0 && Math.random() < 0.7) mist();
      st.lastB = b;
    }
    render(pose());
    tickShards(dt);
    tickSprites();
    raf = requestAnimationFrame(frame);
  }

  function reset() {
    timers.length = 0; actions.length = 0;
    clearMarks();
    sprites.forEach(s => s.node.remove()); sprites.length = 0;
    Object.assign(st, { n: 0, stage: 0, hatched: false, overlay: [0, 0, 0], inner: 0, glow: 0, nest: 1, busy: false, axOff: 0 });
    setAge(-1, 0);
    parts.shell.removeAttribute('display'); parts.shellR.removeAttribute('display');
    parts.pieces.forEach(p2 => { p2.s = null; p2.g.setAttribute('display', 'none'); });
  }

  // straight to the state after answer n (no animation): starting mid-round, or the grown-up on the victory screen
  function jumpTo(n) {
    if (!rigs.length) { pendingJump = n; return; }
    reset();
    if (n <= 0) return;
    st.n = n;
    if (n < 3) { st.stage = n; st.overlay = [[0, 0, 0], [1, 0, 0], [0, 1, 0]][n]; st.inner = [0, 0.2, 0.42][n]; return; }
    st.stage = 3; st.hatched = true;
    parts.shell.setAttribute('display', 'none'); parts.shellR.setAttribute('display', 'none');
    const i = ageFor(n);
    setAge(i, Math.min(n, 20));
    st.nest = i === 0 ? 1 : 0;
    st.nextBlink = clock + 1.5; st.nextFlick = clock + 2.5; st.nextSettle = clock + 4;
  }

  function showView(dx, dy) {
    const s = [vb[0] + dx, vb[1] + dy, vb[2], vb[3]].map(v => +v.toFixed(2)).join(' ');
    svg.setAttribute('viewBox', s);
    if (top) top.setAttribute('viewBox', s);
  }

  const api = {
    // the camera: what part of the cave shows, in cave px [x, y, w, h]. covers = the painting fills the screen
    // (when it does not, its edges fade into the dark of the cave).
    setView(view, fills = true) {
      vb = view; covers = fills;
      showView(0, 0);
      if (parts.edges) parts.edges.setAttribute('display', fills ? 'none' : 'inline');
      if (marks.zero) placeFrame();
    },
    // one of her five powers ('snowflake' 'shard' 'breath' 'blizzard' 'zero', or the game's skill name): after
    // whatever she is doing now. False if she cannot (still an egg, or not loaded yet).
    power(id) {
      const key = POWERS[id] ? id : POWER_OF[id];
      if (!key || !rigs.length || !st.hatched) return false;
      jobs.push({ power: key }); pump(); return true;
    },
    setSpeed(s) { speed = clamp(+s || 1, 0.05, 4); },
    // a right answer: she eats `label` (it flies from `from`, cave px, a bubble of radius r0) and grows to answer n
    feed(n, { label = '', from = null, r0 = 46 } = {}) { jobs.push({ n: Math.min(20, Math.max(0, Math.round(n))), label, from, r0 }); pump(); },
    jump(n) { jobs.length = 0; jumpTo(n); },
    roar() { if (rigs.length && st.hatched) roar(); },
    flap() { if (rigs.length && st.hatched) flap(2); },
    state: () => ({ ...st, clock, jobs: jobs.length, sprites: sprites.length }),
    // where she is on screen right now (for the browser checks)
    rect() {
      const g = st.age >= 0 ? ages[st.age].root : parts.eggG;
      if (!g) return null;
      const b = g.getBoundingClientRect();
      return { l: b.left, t: b.top, r: b.right, b: b.bottom };
    },
    grow,
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      while (svg.firstChild) svg.firstChild.remove();
      if (top) while (top.firstChild) top.firstChild.remove();
    },
    ready: null,
  };

  api.ready = loadFrost(base, version).then(data => {
    if (dead) return;
    egg = data.egg; rigs = data.rigs;
    build();
    api.setView(vb, covers);
    reset();
    if (pendingJump) jumpTo(pendingJump);
    last = performance.now();
    raf = requestAnimationFrame(frame);
    pump();
    if (onReady) onReady();
  });
  return api;
}
