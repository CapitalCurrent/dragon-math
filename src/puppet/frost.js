// THE FROST WING: her sizes, her place in the cave, her colours and her five powers. The engine that moves her is
// dragonPuppet.js. (v2.10.0; split from the engine when Ember became a puppet too. Nothing about her changed.)
import { puddlePoints, inside, seeded, lerp, clamp, easeOut, easeIn, back, rand } from './puppetMath';

const FLOOR = 790, NEST = 520;
// her four ages (sc = painting px per sheet px; K = cave px per sheet px)
const K = 1.04;
export const AGES = [
  { id: 'a1', name: 'baby', sc: 3.9079, breath: 3.0, jaw: -22 },
  { id: 'a2', name: 'young', sc: 3.0687, breath: 3.4, jaw: -17 },
  { id: 'a3', name: 'teen', sc: 2.3015, breath: 3.8, jaw: -16 },
  { id: 'a4', name: 'grown-up', sc: 1.7754, breath: 4.2, jaw: -15 },
];
AGES.forEach(A => { A.ks = K / A.sc; });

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

export const PUDDLE = 'M460 768 L560 764 L680 766 L725 772 L722 782 L700 792 L650 800 L628 808 L612 822 L590 838 L560 852 ' +
  'L520 864 L470 869 L400 871 L330 871 L296 867 L298 840 L316 819 L345 812 L380 806 L404 797 L410 786 L430 776 Z';
// the puddle's soft edge (tools/dragon-morph/puppet/puddle_mask.py, from PUDDLE): the reflections fade out at the
// water's edge instead of being cut by a line, and are a little weaker nearer the viewer. Its box, cave px:
export const PUDDLE_BOX = { x: 284, y: 752, w: 453, h: 131 };
const PTS = puddlePoints(PUDDLE);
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

// the game's skill names -> her powers
export const POWER_OF = { 'Snowflake': 'snowflake', 'Ice Shard': 'shard', 'Freeze Breath': 'breath', 'Blizzard': 'blizzard', 'Absolute Zero': 'zero' };

function frostPowers(E) {
  const { P, el, url, svg, parts, st, calm, base, q, after, play, anim, spawn, sprites, sparkle, ripples, mist, flap, land, touch,
    shake, seen, snoutAt, feetX, bodyW, sizeK, heart, height } = E;
  const AGES = FROST.AGES, inPuddle = (x, y) => inside(PTS, x, y);
  // ---- her five powers (Ryan 12/24: "all the super powers seem to do the same thing ... they all leave ice
  // spikes"; the plan he and Iona said yes to 12/25). Each one comes from her, in the cave, with its own move, and
  // leaves its own mark: snowflakes resting on the rock, a ring of ice crystals, the puddle frozen over (it thaws),
  // snow settled over the cave, frost ferns + icicles. The marks stay for the round (or until a frost swirl / a thaw).
  const marks = { flakes: [], crystals: [], iceUntil: 0, ice: 0, snow: 0, zero: null };
  const frozen = () => marks.ice > 0.5;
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
      const t0 = E.clock;
      const tick = () => {   // the stream: puffs and glints from her mouth toward the water, for 1.1 s
        if (E.clock - t0 > 1.1 || st.age < 0) return;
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
    marks.ice = 1; marks.iceUntil = E.clock + 26;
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
    z.top = Math.max(E.vb[1], 0);
    z.ice.setAttribute('transform', '');
    const n = 18, k = Math.min(E.vb[3], 900) / 620;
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
    if (z.top !== undefined) z.ice.setAttribute('transform', `translate(0 ${(Math.max(E.vb[1], 0) - z.top).toFixed(1)})`);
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
  function buildIce(svg) {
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
  function clearMarks() {
    marks.flakes.forEach(n => n.remove()); marks.flakes.length = 0;
    marks.crystals.forEach(set => set.forEach(c => { c.holder.remove(); if (c.rh) c.rh.remove(); })); marks.crystals.length = 0;
    marks.ice = 0; marks.iceUntil = 0; if (parts.ice) parts.ice.setAttribute('display', 'none');
    marks.snow = 0; if (parts.snow) { parts.snow.setAttribute('display', 'none'); parts.snow.setAttribute('opacity', 0); }
    if (marks.zero) { marks.zero.g.setAttribute('display', 'none'); while (marks.zero.ice.firstChild) marks.zero.ice.firstChild.remove(); }
  }
  return {
    names: POWER_OF,
    run: { snowflake: powerSnowflake, shard: powerShard, breath: powerBreath, blizzard: powerBlizzard, zero: powerZero },
    secs: { snowflake: 1.5, shard: 1.3, breath: 2.3, blizzard: 2.7, zero: 3.5 },   // seconds she is busy
    defs: `
      <g id="${P}flakeG"><path d="${FLAKE}" fill="none" stroke="#9fdcff" stroke-width="3.2" stroke-opacity=".45" stroke-linecap="round"/><path d="${FLAKE}" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/></g>
      <linearGradient id="${P}ice" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3f93c9" stop-opacity=".85"/><stop offset=".55" stop-color="#a9e6fb" stop-opacity=".9"/><stop offset="1" stop-color="#f4fdff" stop-opacity=".95"/></linearGradient>
      <linearGradient id="${P}iceSheet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eefbff" stop-opacity=".5"/><stop offset=".5" stop-color="#cdeffc" stop-opacity=".3"/><stop offset="1" stop-color="#b9e6fa" stop-opacity=".4"/></linearGradient>
      <linearGradient id="${P}icicle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8feff" stop-opacity=".95"/><stop offset=".6" stop-color="#bfeefe" stop-opacity=".85"/><stop offset="1" stop-color="#8fd8f5" stop-opacity=".6"/></linearGradient>
      <radialGradient id="${P}frame" cx=".5" cy=".5" r=".72"><stop offset=".58" stop-color="#e6f8ff" stop-opacity="0"/><stop offset=".86" stop-color="#e6f8ff" stop-opacity=".42"/><stop offset="1" stop-color="#f4fcff" stop-opacity=".9"/></radialGradient>
      <clipPath id="${P}puddleClip"><path d="${PUDDLE}"/></clipPath>
      <clipPath id="${P}iceReveal"><circle cx="0" cy="0" r="0"/></clipPath>
      <clipPath id="${P}zeroReveal"><circle cx="0" cy="0" r="0"/></clipPath>`,
    // drawn between the floor and her
    build() {
      parts.iceReveal = svg.querySelector(`#${P}iceReveal circle`);
      parts.zeroReveal = svg.querySelector(`#${P}zeroReveal circle`);
      buildIce(svg);                       // the frozen puddle (Freeze Breath)
      // the snow that settles after her Blizzard (snow_cover.py; not waited for at the start: it loads meanwhile)
      parts.snow = el('image', { href: `${base}/snow.webp${q}`, x: 0, y: 0, width: 1600, height: 900, preserveAspectRatio: 'xMidYMid slice', opacity: 0, display: 'none' }, svg);
    },
    clear: clearMarks,
    tick() { if (marks.iceUntil && E.clock > marks.iceUntil) thaw(); },
    view() { if (marks.zero) placeFrame(); },
    crust: frozen,                         // the puddle is solid: things land on ice, not in water
    dim: () => 0.6 * marks.ice,            // how much of the reflection is hidden
    swirl() { marks.crystals.forEach(meltCrystals); marks.crystals.length = 0; },   // she comes out bigger: the ice ring melts
  };
}

export const FROST = {
  id: 'frost', label: 'Frost Wing', FLOOR, NEST, TAIL_ROOM: 250, WET: [408, 700], PUDDLE, PUDDLE_BOX, AGES, GROW,
  WORLD: { x0: 236, y0: 132, x1: 904, y1: 800 },   // what the camera must keep on screen (camera.js)
  shadeX: -1,      // the moonlight comes in from the cave mouth on the right: shadows fall to the left
  farWing: 0.6,    // how her far wing follows the near one
  reflect: 0.46,
  early: [],       // extra pictures to load before the start
  C: {
    pool: '#9fe8ff', puff: ['#f2fcff', '#bdefff'], dust: ['#aebdcc', '#7f93a8'], flash: ['#ffffff', '#c9f4ff', '#8be9ff'],
    ring: ['#ffffff', '#e8fbff', '#bdefff', '#8be9ff'], shade: '#01060f', contact: '#01050c', dark: '#04070d', maw: ['#22123a', '#8a3a62'], fang: ['#f4fbff', '#9fc6dc'],
    ball: ['#e1f5fe', '#4fc3f7'], halo: '#8be9ff', ink: '#0b2a4a', star: '#e9fbff', glint: '#ffffff', ripple: '#cdf3ff', drop: '#dff7ff', dot: '#e6faff', swirlStar: '#f4fdff',
  },
  powers: frostPowers,
};
