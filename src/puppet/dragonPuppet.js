// THE DRAGON PUPPET - Iona's dragons, cut into parts that this code moves (Frost Wing v2.10.0, Ember Drake next).
//
// Four paintings per dragon (baby, young, teen, grown-up), all from one sheet Iona picked. Each painting is cut into
// parts (wings, body, tail, head, jaw, closed eye, horns); every part has a deeper-coloured twin and a glow twin. She
// grows a little every right answer (the dragon's GROW table), and three swirls (answers 6, 11, 17) change how she
// looks without changing how big she is. The egg cracks along its own pattern and shatters into real pieces of the
// egg picture. The floor answers back: ripples and splashes in the puddle, dust on the rock, shadows, a reflection.
//
// This is the engine of the approved Frost Wing page (tools/dragon-morph/puppet/round2.html). What is different about
// each dragon - sizes, place, colours, powers - is in her own file: frost.js, ember.js.
//
// The legs are never redrawn or moved: two hind legs on the floor, two front legs held up like arms, at every age
// (Iona counts them). Everything is drawn in CAVE px: the cave painting is 1600 x 900.
import { SPANS, ageFor, growAt, mul, T, S, R, about, at, css, lerp, clamp, easeOut, easeIn, back, rand, STAR, pick } from './puppetMath';

const NS = 'http://www.w3.org/2000/svg';

// ---- loading: the rigs (small JSON) and every part picture, fetched once per page and shared ----
const cache = {};
const loadImage = src => new Promise((ok, bad) => { const i = new Image(); i.onload = ok; i.onerror = () => bad(new Error(src)); i.src = src; });
export function assetList(egg, rigs, D) {
  const list = Object.keys(egg.parts).map(n => `egg/${n}.webp`);
  rigs.forEach((r, i) => Object.keys(r.parts).forEach(n => {
    if (n === 'glow') return;
    const d = D.AGES[i].id;
    list.push(`${d}/${n}.webp`, `${d}/${n}_deep.webp`);
    if (n !== 'eye_shut') list.push(`${d}/${n}_glow.webp`);
  }));
  rigs.forEach((r, i) => { if (r.refl) list.push(`${D.AGES[i].id}/base_r.webp`, `${D.AGES[i].id}/tail_r.webp`); if (r.wet) list.push(`${D.AGES[i].id}/feet_wet.webp`); });
  list.push('puddle_mask.webp', ...D.early);
  return list;
}
export function loadDragon(D, base, version = '') {
  const key = base + '|' + version;
  if (cache[key]) return cache[key];
  const q = version ? `?v=${version}` : '';
  const json = p => fetch(`${base}/${p}${q}`).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
  cache[key] = Promise.all([json('egg/egg.json'), ...D.AGES.map(A => json(`${A.id}/rig.json`))])
    .then(js => {
      const egg = js[0], rigs = js.slice(1);
      return Promise.all(assetList(egg, rigs, D).map(s => loadImage(`${base}/${s}${q}`))).then(() => ({ egg, rigs }));
    });
  cache[key].catch(() => { delete cache[key]; });   // a failed load can be tried again
  return cache[key];
}

let instances = 0;

// D: which dragon (FROST, EMBER). svg: the <svg> to draw into (cave px). top: an optional second <svg> above the game's buttons, with the same
// view, for the number that flies into her mouth. cave: the cave painting's URL. onAge(i): her age changed
// (-1 egg, 0 baby .. 3 grown-up). onReady(): every picture is in.
export function createPuppet(D, { svg, top = null, base, version = '', cave, onAge, onReady }) {
  const { FLOOR, NEST, TAIL_ROOM, WET, PUDDLE_BOX, AGES, C } = D;
  const P = `${D.id}${++instances}-`;
  const grow = (i, nv) => growAt(D.GROW, i, nv);
  const wet = x => x > WET[0] && x < WET[1];                                  // where her feet (or a bit of shell) splash, not dust
  const wetness = x => clamp((x - WET[0]) / 24) * clamp((WET[1] - x) / 24);   // 0 on the rock, 1 in the water
  const MIR = [1, 0, 0, -1, 0, 2 * FLOOR];                                    // upside down about the floor line
  // the egg in the cave (egg.json may say where its foot is and how big it is; Frost's picture has none of that)
  let E0 = null, EGG = null, EGG_MID = null, ES = 0.75;
  function placeEgg(egg) {
    E0 = { cx: 128, floor: 395, es: 0.75, pivot: [128, 336], mid: [128, 170], burst: [128, 200], low: 270, ...egg };
    ES = E0.es; EGG = mul(T(NEST - E0.cx * ES, FLOOR - E0.floor * ES), S(ES, ES)); EGG_MID = at(EGG, E0.mid);
  }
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
      <radialGradient id="${P}pool"><stop offset="0" stop-color="${C.pool}" stop-opacity=".28"/><stop offset="1" stop-color="${C.pool}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}puff"><stop offset="0" stop-color="${C.puff[0]}" stop-opacity=".9"/><stop offset=".55" stop-color="${C.puff[1]}" stop-opacity=".35"/><stop offset="1" stop-color="${C.puff[1]}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}dust"><stop offset="0" stop-color="${C.dust[0]}" stop-opacity=".75"/><stop offset=".6" stop-color="${C.dust[1]}" stop-opacity=".3"/><stop offset="1" stop-color="${C.dust[1]}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}flash"><stop offset="0" stop-color="${C.flash[0]}" stop-opacity="1"/><stop offset=".4" stop-color="${C.flash[1]}" stop-opacity=".75"/><stop offset="1" stop-color="${C.flash[2]}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}frost"><stop offset="0" stop-color="${C.ring[0]}" stop-opacity=".0"/><stop offset=".55" stop-color="${C.ring[1]}" stop-opacity=".55"/><stop offset=".8" stop-color="${C.ring[2]}" stop-opacity=".35"/><stop offset="1" stop-color="${C.ring[3]}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}shade"><stop offset="0" stop-color="${C.shade}" stop-opacity="1"/><stop offset="1" stop-color="${C.shade}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}contact"><stop offset="0" stop-color="${C.contact}" stop-opacity="1"/><stop offset=".5" stop-color="${C.contact}" stop-opacity=".75"/><stop offset="1" stop-color="${C.contact}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${P}fadeB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.dark}" stop-opacity="0"/><stop offset="1" stop-color="${C.dark}" stop-opacity="1"/></linearGradient>
      <linearGradient id="${P}fadeT" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${C.dark}" stop-opacity="0"/><stop offset="1" stop-color="${C.dark}" stop-opacity="1"/></linearGradient>
      <linearGradient id="${P}fadeL" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${C.dark}" stop-opacity="0"/><stop offset="1" stop-color="${C.dark}" stop-opacity="1"/></linearGradient>
      <linearGradient id="${P}fadeR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.dark}" stop-opacity="0"/><stop offset="1" stop-color="${C.dark}" stop-opacity="1"/></linearGradient>
      <mask id="${P}puddle" maskUnits="userSpaceOnUse" x="${PUDDLE_BOX.x}" y="${PUDDLE_BOX.y}" width="${PUDDLE_BOX.w}" height="${PUDDLE_BOX.h}">
        <image href="${base}/puddle_mask.webp${q}" x="${PUDDLE_BOX.x}" y="${PUDDLE_BOX.y}" width="${PUDDLE_BOX.w}" height="${PUDDLE_BOX.h}" preserveAspectRatio="none"/></mask>
      <linearGradient id="${P}maw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.maw[0]}"/><stop offset="1" stop-color="${C.maw[1]}"/></linearGradient>${pw.defs}`;
    // past the edges of the painting (a tall phone shows more than the painting): the dark of the cave
    el('rect', { x: -6000, y: -6000, width: 13600, height: 12900, fill: C.dark }, svg);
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
    parts.eggCast = el('ellipse', { cx: NEST + 70 * D.shadeX, cy: FLOOR + 2, rx: 150, ry: 11, fill: url('shade'), opacity: 0 }, svg);
    parts.eggShade = el('ellipse', { cx: NEST + 8, cy: FLOOR - 1, rx: 104, ry: 9, fill: url('contact'), opacity: 0 }, svg);
    parts.cast = el('ellipse', { cx: NEST, cy: FLOOR + 3, rx: 160, ry: 12, fill: url('shade'), opacity: 0 }, svg);
    parts.shadow = el('ellipse', { cx: NEST, cy: FLOOR, rx: 160, ry: 12, fill: url('contact'), opacity: 0 }, svg);
    parts.reflect = el('g', { mask: url('puddle'), opacity: D.reflect }, svg);
    // the nest meets its reflection where it touches the water (Ryan 12/25: "no gap between the bottom of the rock
    // nest and the reflection"): the back stones and the shell flip about where the middle of the nest sits on the
    // water; the front stones' reflection is baked, flipped about each column's own contact (water_line.py).
    const backLine = (egg.reflect && egg.reflect.back_line) || E0.floor;
    parts.eggR = el('g', {}, parts.reflect);
    const eggBackR = el('g', { transform: css(mul(EGG, [1, 0, 0, -1, 0, 2 * backLine])) }, parts.eggR);
    if (E.pile_back) img(eggBackR, 'egg', 'pile_back', E.pile_back);   // an egg on a stand (Ember's) has nothing behind it
    parts.shellR = el('g', {}, eggBackR);
    img(parts.shellR, 'egg', 'shell', E.shell);
    const eggFrontR = el('g', { transform: css(E.pile_front_r ? EGG : mul(MIR, EGG)) }, parts.eggR);
    img(eggFrontR, 'egg', E.pile_front_r ? 'pile_front_r' : 'pile_front', E.pile_front_r || E.pile_front);
    parts.reflectMarks = el('g', {}, parts.reflect);   // the ice crystals standing in the water
    parts.floorFx = el('g', {}, svg);   // ripples, on the water under her
    pw.build();                          // what a power leaves on the floor (ice, snow, embers), under her
    parts.marksBack = el('g', {}, svg);  // marks on the floor behind her feet

    parts.world = el('g', {}, svg);
    parts.eggG = el('g', { transform: css(EGG) }, parts.world);
    if (E.pile_back) img(parts.eggG, 'egg', 'pile_back', E.pile_back);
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
      // her reflection: baked upside down about where each foot and the tail meet the water (water_line.py), so there
      // is no gap under the far foot; a rig without it (Frost) is flipped about the floor line
      const F = rig.refl;
      g.rBody = el('g', {}, g.rRoot); img(g.rBody, dir, F ? 'base_r' : 'base', F ? F.base : K2.base);
      g.rTail = el('g', {}, g.rBody); img(g.rTail, dir, F ? 'tail_r' : 'tail', F ? F.tail : K2.tail);
      g.body = el('g', {}, g.root);
      if (K2.farwing) { g.far = el('g', {}, g.body); dual(g.far, 'farwing'); }
      g.wing = el('g', {}, g.body); dual(g.wing, 'wing'); g.sparkWing = el('g', {}, g.wing);
      dual(g.body, 'base'); g.sparkBase = el('g', {}, g.body);
      g.tail = el('g', {}, g.body); dual(g.tail, 'tail');
      if (rig.wet) g.wet = img(g.body, dir, 'feet_wet', rig.wet, { opacity: 0 });   // her toes under the water
      g.head = el('g', {}, g.body);
      g.maw = el('path', { fill: url('maw') }, g.head);
      dual(g.head, 'head');
      if (rig.fangs) el('path', { d: rig.fangs, fill: C.fang[0], stroke: C.fang[1], 'stroke-width': 1 }, g.head);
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
        <radialGradient id="${P}ball" cx=".35" cy=".35" r=".75"><stop offset="0" stop-color="${C.ball[0]}"/><stop offset="1" stop-color="${C.ball[1]}"/></radialGradient>
        <radialGradient id="${P}halo"><stop offset="0" stop-color="${C.halo}" stop-opacity=".55"/><stop offset="1" stop-color="${C.halo}" stop-opacity="0"/></radialGradient>`;
      parts.topFx = el('g', {}, top);
    } else {
      const ndefs = el('defs', {}, svg);
      ndefs.innerHTML = `
        <radialGradient id="${P}ball" cx=".35" cy=".35" r=".75"><stop offset="0" stop-color="${C.ball[0]}"/><stop offset="1" stop-color="${C.ball[1]}"/></radialGradient>
        <radialGradient id="${P}halo"><stop offset="0" stop-color="${C.halo}" stop-opacity=".55"/><stop offset="1" stop-color="${C.halo}" stop-opacity="0"/></radialGradient>`;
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
    const ro = (D.reflect * (1 - pw.dim())).toFixed(3);
    if (ro !== parts.reflectAt) { parts.reflect.setAttribute('opacity', ro); parts.reflectAt = ro; }
    parts.shell.setAttribute('transform', `rotate(${p.eggRot.toFixed(3)} ${E0.pivot[0]} ${E0.pivot[1]})`);
    parts.shellR.setAttribute('transform', `rotate(${p.eggRot.toFixed(3)} ${E0.pivot[0]} ${E0.pivot[1]})`);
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
    if (g.far) g.far.setAttribute('transform', css(mul(un(Pv.farwing), about(mul(R(p.wing * D.farWing), S(q2.ws)), Pv.farwing))));
    g.wing.setAttribute('transform', css(mul(un(Pv.wing), about(mul(R(p.wing), S(q2.ws)), Pv.wing))));
    const tail = css(about(mul(R(p.tail), S(q2.ts)), Pv.tail));
    g.tail.setAttribute('transform', tail);
    const F = r.refl;   // baked: drawn the right way up; when she hops, it sinks as she rises
    g.rRoot.setAttribute('transform', css(F ? mul(T(ax, FLOOR + p.hop), mul(S(-ks, ks), T(-f[0], -f[1]))) : mul(MIR, root))); g.rRoot.setAttribute('opacity', p.alpha.toFixed(3));
    g.rBody.setAttribute('transform', css(body)); g.rTail.setAttribute('transform', F ? css(about(mul(R(-p.tail), S(q2.ts)), F.pivot)) : tail);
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
    parts.cast.setAttribute('cx', (ax + D.shadeX * (0.45 * w + 0.5 * p.hop)).toFixed(1));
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
      const s = el('path', { d: STAR, fill: pick(C.star) });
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
    const s = el('path', { d: STAR, fill: pick(C.glint) });
    spawn(s, 0.9, (u, nd) => {
      const k = Math.sin(Math.PI * u);
      nd.setAttribute('transform', `translate(${x} ${y}) rotate(${(spin * u).toFixed(1)}) scale(${(sz / 7 * k).toFixed(3)})`);
      nd.setAttribute('opacity', (0.95 * k).toFixed(3));
    }, where === 'base' ? g.sparkBase : where === 'wing' ? g.sparkWing : g.sparkHead);
  }

  // ---- the floor: ripples and splashes in the puddle, dust on the rock ----
  function ripples(x, y, k, n = 3, r0 = 8) {
    for (let j = 0; j < n; j++) after(j * 0.16, () => {
      const e = el('ellipse', { cx: x, cy: y + 2, rx: r0, ry: r0 * 0.17, fill: 'none', stroke: C.ripple, 'stroke-width': 2 });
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
      const c = el('circle', { cx: x, cy: y, r: r0, fill: pick(C.drop) });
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
    if (wet(x) && pw.crust()) { if (power > 0.3) sparkle(x, FLOOR - 2, Math.round(2 + 4 * power), 40 * k, 0.45); return; }   // on the ice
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
    const [cx, cy] = E0.burst;
    parts.pieces.forEach(p2 => {
      const dx = p2.cx - cx, dy = p2.cy - cy, len = Math.hypot(dx, dy) || 1;
      const low = p2.cy > E0.low;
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
    // an egg's stand goes with the shell, in the flash: left behind her, its claw looks like a fifth leg
    if (egg.stand) play(0.3, u => { st.nest = 1 - u; });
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
      const c = el('circle', { r: sz, fill: pick(C.dot) });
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
      'font-family': 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', fill: '#ffffff', stroke: C.ink, 'stroke-width': r0 * 0.09,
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
      const c = Math.random() < 0.25 ? el('path', { d: STAR, fill: pick(C.swirlStar) }) : el('circle', { r: sz, fill: pick(C.dot) });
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
      pw.swirl();   // a mark that stood round her when she was smaller goes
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
        if (!egg.stand) play(0.7, u => { st.nest = 1 - easeOut(u); });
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

  // ---- her five powers live with her (frost.js, ember.js): each one comes from her, in the cave, with its own move,
  // and leaves its own mark for the round. These are the helpers they share.
  let shakeFx = null;
  const snoutAt = () => at(M.head, rigs[st.age].marks.snout);
  const bodyW = () => (rigs[st.age].bbox[2] - rigs[st.age].bbox[0]) * sizeOf(st.age, st.nv);
  const anim = (dur, fn, done) => play(dur, u => fn(u), done);   // an animation that is not part of her pose
  function shake(dur, amp) { if (calm === 1) shakeFx = { t0: clock, dur, amp }; }
  // the part of the painting that shows (a tall phone shows dark cave below it, where the game's buttons are)
  function seen() { const x0 = Math.max(vb[0], 0), y0 = Math.max(vb[1], 0); return [x0, y0, Math.min(vb[0] + vb[2], 1600) - x0, Math.min(vb[1] + vb[3], 900) - y0]; }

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
    if (power) { if (st.hatched && st.age >= 0 && pw.run[power]) { pw.run[power](); busyFor(pw.secs[power]); } else pump(); return; }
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
  // the way from answer a to answer b: a swirl into each new age on the way (at that age's first answer),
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
    pw.tick();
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
    pw.clear(); shakeFx = null;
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
    st.nest = i === 0 && !egg.stand ? 1 : 0;
    st.nextBlink = clock + 1.5; st.nextFlick = clock + 2.5; st.nextSettle = clock + 4;
  }

  function showView(dx, dy) {
    const s = [vb[0] + dx, vb[1] + dy, vb[2], vb[3]].map(v => +v.toFixed(2)).join(' ');
    svg.setAttribute('viewBox', s);
    if (top) top.setAttribute('viewBox', s);
  }

  const E = {   // what her powers may use
    P, el, url, at, svg, parts, st, calm, base, q, M, after, play, anim, spawn, sprites, sparkle, ripples, droplets, dust, mist, flap, roar, land, touch, shake, seen,
    snoutAt, feetX, bodyW, sizeK, sizeOf, heart, height, wet, get rigs() { return rigs; }, get clock() { return clock; }, get vb() { return vb; },
  };
  const pw = D.powers(E);

  const api = {
    // the camera: what part of the cave shows, in cave px [x, y, w, h]. covers = the painting fills the screen
    // (when it does not, its edges fade into the dark of the cave).
    setView(view, fills = true) {
      vb = view; covers = fills;
      showView(0, 0);
      if (parts.edges) parts.edges.setAttribute('display', fills ? 'none' : 'inline');
      pw.view();
    },
    // one of her five powers (its id in frost.js / ember.js, or the game's skill name): after
    // whatever she is doing now. False if she cannot (still an egg, or not loaded yet).
    power(id) {
      const key = pw.run[id] ? id : pw.names[id];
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

  api.ready = loadDragon(D, base, version).then(data => {
    if (dead) return;
    egg = data.egg; rigs = data.rigs;
    placeEgg(egg);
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