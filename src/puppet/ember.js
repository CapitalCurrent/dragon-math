// THE EMBER DRAKE: her sizes, her place in the lava cave, her colours and her five powers. The engine that moves her is
// dragonPuppet.js. Iona picked her look 12/25; her egg is her own pick of 9/6 (the spiral egg on its claw stand), unchanged.
import { puddlePoints, inside, lerp, clamp, easeOut, easeIn, back, rand, pick } from './puppetMath';

const FLOOR = 790, NEST = 640;
// her four ages (sc = painting px per sheet px; ks = cave px per painting px)
const K = 1.04;
export const AGES = [
  { id: 'a1', name: 'baby', sc: 3.6667, breath: 2.9, jaw: -15 },
  { id: 'a2', name: 'young', sc: 2.8276, breath: 3.3, jaw: -14 },
  { id: 'a3', name: 'teen', sc: 2.5126, breath: 3.7, jaw: -14 },
  { id: 'a4', name: 'grown-up', sc: 1.7447, breath: 4.2, jaw: -14 },
];
AGES.forEach(A => { A.ks = K / A.sc; });

// how she grows, answer by answer (tools/dragon-morph/puppet/growth/grow_plan.py, DRAGON=ember).
// Each row: size · wings · head · tail tip · horns · body width · body height · hotter lava.
export const GROW = [
  { n0: 3, rows: [
    [0.2269, 1, 1, 1, 1, 1, 1, 0],                                          // 3
    [0.2337, 1.0432, 1.0432, 1.0432, 1, 0.9767, 1.0433, 0.05],              // 4
    [0.2455, 1.061, 1.0042, 1.0679, 1.0127, 0.9533, 1.0867, 0.1],           // 5
    [0.2579, 1.0789, 0.9663, 1.0929, 1.0256, 0.93, 1.13, 0.15],             // 6 (inside the swirl)
  ] },
  { n0: 6, rows: [
    [0.2362, 1.0491, 1.1713, 1.0357, 0.975, 1, 1, 0.15],                    // 6
    [0.2587, 1.0235, 1.0815, 1.017, 0.9874, 1, 1, 0.2],                     // 7
    [0.2829, 1, 1, 1, 1, 1, 1, 0.25],                                       // 8
    [0.2963, 1.0194, 1.0117, 1.0186, 0.997, 0.9833, 1.03, 0.3],             // 9
    [0.3105, 1.0384, 1.0227, 1.0367, 0.9941, 0.9667, 1.06, 0.35],           // 10
    [0.3256, 1.0569, 1.0331, 1.0544, 0.9911, 0.95, 1.09, 0.4],              // 11 (inside the swirl)
  ] },
  { n0: 11, rows: [
    [0.3203, 1.0248, 1.0445, 1.0268, 1.0075, 1, 1, 0.4],                    // 11
    [0.3453, 1.0147, 1.0264, 1.0159, 1.0045, 1, 1, 0.45],                   // 12
    [0.3722, 1.0049, 1.0087, 1.0053, 1.0015, 1, 1, 0.5],                    // 13
    [0.4009, 0.9996, 0.9945, 0.9981, 1.0035, 1, 1, 0.55],                   // 14
    [0.4316, 0.9989, 0.9837, 0.9944, 1.0106, 1, 1, 0.6],                    // 15
    [0.4646, 0.9982, 0.973, 0.9907, 1.0177, 1, 1, 0.65],                    // 16
    [0.5001, 0.9976, 0.9625, 0.987, 1.0248, 1, 1, 0.7],                     // 17 (inside the swirl)
  ] },
  { n0: 17, rows: [
    [0.5177, 1.0011, 1.0166, 1.0057, 0.9895, 1, 1, 0.7],                    // 17
    [0.5573, 1.0004, 1.0055, 1.0019, 0.9965, 1, 1, 0.75],                   // 18
    [0.5993, 1, 1, 1, 1, 1, 1, 0.8],                                        // 19
    [0.6438, 1, 1, 1, 1, 1, 1, 0.85],                                       // 20
  ] },
];

// the still pool on her cave floor, traced from the painting (it mirrors the lava light)
export const PUDDLE = 'M443 806 L447 790 L460 772 L480 764 L505 760 L560 757 L600 753 L640 754 L700 758 L760 761 L812 763 L835 768 L846 776 L838 784 ' +
  'L820 797 L800 804 L770 808 L735 810 L715 818 L695 830 L670 837 L630 842 L590 847 L540 848 L508 847 L485 838 L470 834 L455 828 L448 820 Z';
export const PUDDLE_BOX = { x: 431, y: 741, w: 427, h: 119 };
const PTS = puddlePoints(PUDDLE);

export const POWER_OF = { 'Spark': 'spark', 'Smoke Puff': 'smoke', 'Fire Breath': 'breath', 'Flame Shield': 'shield', 'Inferno Blast': 'inferno' };

// painted fire (tools/dragon-morph/puppet/fire_init.py + the engine): four flames and three jets, picture px
const FLAMES = [[138, 380], [131, 380], [137, 380], [127, 380]], JETS = [[820, 269], [820, 339], [820, 277]];
const LAVA = [80, 670, 1120, 240];   // where the baked cracks lie, cave px (lava_bake.js)

function emberPowers(E) {
  const { P, el, url, svg, parts, st, M, calm, after, play, anim, spawn, sprites, sparkle, ripples, droplets, mist, land, touch,
    shake, seen, snoutAt, feetX, bodyW, sizeK, heart, height, base, q } = E;
  const inPool = (x, y) => inside(PTS, x, y);
  // what her powers leave behind for the round
  const marks = { embers: [], fires: [], boil: 0, boilUntil: 0, nextBubble: 0, nextSteam: 0, smoke: 0, lava: 0, frame: 0 };
  const jawOf = () => AGES[st.age].jaw;

  function steam(x, y, k, n = 3) {
    for (let i = 0; i < n; i++) after(i * 0.08, () => {
      const c = el('circle', { fill: url('steam') }), dx = rand(-22, 22) * k, r1 = rand(20, 38) * k, up = rand(50, 110) * k;
      spawn(c, rand(0.9, 1.5), (u, nd) => {
        nd.setAttribute('cx', (x + dx * u).toFixed(1)); nd.setAttribute('cy', (y - up * easeOut(u)).toFixed(1));
        nd.setAttribute('r', lerp(5, r1, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (0.5 * (1 - u) * Math.min(1, u * 6)).toFixed(3));
      });
    });
  }
  // a glowing crumb that stays on the rock
  function restEmber(x, y, s) {
    const g = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})` }, parts.marksBack);
    el('ellipse', { rx: 13, ry: 5, fill: url('emberGlow') }, g);
    el('ellipse', { rx: 2.6, ry: 1.5, fill: '#ffe7a3' }, g);
    marks.embers.push({ g, w: rand(1.4, 3.2), ph: rand(0, 6.3) });
    while (marks.embers.length > 26) marks.embers.shift().g.remove();
  }

  // ✨ Spark: she whips her tail; its arrow tip cracks, and sparks shower down, bounce on the rock and go on glowing
  function powerSpark() {
    play(1.35, (u, p) => {
      const t = u * 1.35, wind = t < 0.4 ? easeOut(t / 0.4) : t < 0.5 ? 1 - (t - 0.4) / 0.1 : 0;
      const whip = t < 0.4 ? 0 : t < 0.52 ? easeIn((t - 0.4) / 0.12) : Math.exp(-4 * (t - 0.52)) * Math.cos((t - 0.52) * 14);
      p.tail += (13 * wind - 15 * whip) * calm; p.head += (4 * wind - 5 * whip) * calm; p.wing += -8 * wind * calm;
      p.jaw += jawOf() * 0.45 * (t > 0.45 ? Math.exp(-5 * (t - 0.45)) : 0);
    });
    after(0.5, () => {
      const r = E.rigs[st.age], b = r.parts.tail, [x, y] = E.at(M.body, [b.x + 0.72 * b.w, b.y + 0.05 * b.h]), k = sizeK();
      const fl = el('circle', { cx: x, cy: y, fill: url('flash') });
      spawn(fl, 0.35, (u, nd) => { nd.setAttribute('r', lerp(10, 90 * k, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (1 - u).toFixed(3)); });
      shake(0.15, 2);
      for (let i = 0; i < 30; i++) after(rand(0, 0.18), () => sparkFly(x, y, k));
    });
  }
  function sparkFly(x, y, k) {
    const vx = rand(-90, 420) * k, vy = -rand(120, 430) * Math.sqrt(k), yL = FLOOR + rand(-14, 50);
    const t1 = (-vy + Math.sqrt(vy * vy + 1800 * Math.max(4, yL - y))) / 900, x1 = x + vx * t1, col = pick(['#ffd76a', '#ff9a2e', '#fff3c4', '#ff7a1f']);
    const w = rand(1.6, 3) * Math.sqrt(k), streak = parent => el('line', { stroke: col, 'stroke-width': w.toFixed(2), 'stroke-linecap': 'round' }, parent);
    const put = (nd, px, py, dx, dy) => { const l = Math.hypot(dx, dy) || 1, s = Math.min(13, l * 0.03); nd.setAttribute('x1', (px - dx / l * s).toFixed(1)); nd.setAttribute('y1', (py - dy / l * s).toFixed(1)); nd.setAttribute('x2', px.toFixed(1)); nd.setAttribute('y2', py.toFixed(1)); };
    spawn(streak(), t1, (u, nd) => { const t = u * t1; put(nd, x + vx * t, y + vy * t + 450 * t * t, vx, vy + 900 * t); });
    sprites[sprites.length - 1].done = () => {
      if (inPool(x1, yL)) { ripples(x1, yL, 0.12, 1, 2); if (Math.random() < 0.6) steam(x1, yL, 0.35, 1); return; }   // it hisses out in the water
      const v2 = -(vy + 900 * t1) * rand(0.2, 0.34), t2 = -2 * v2 / 900, vx2 = vx * 0.4;
      spawn(streak(), t2, (u, nd) => { const t = u * t2; put(nd, x1 + vx2 * t, yL + v2 * t + 450 * t * t, vx2, v2 + 900 * t); });
      sprites[sprites.length - 1].done = () => { const x2 = x1 + vx2 * t2; if (Math.random() < 0.55 && !inPool(x2, yL)) restEmber(x2, yL, rand(0.8, 1.5) * Math.sqrt(k)); };
    };
  }

  // 💨 Smoke Puff: three smoke rings from her nose, each bigger; they float up and gather under the ceiling
  function powerSmoke() {
    play(2.0, (u, p) => {
      const t = u * 2, inh = t < 0.35 ? easeOut(t / 0.35) : 1 - easeOut(clamp((t - 0.35) / 0.2));
      let puff = 0; [0.45, 0.85, 1.25].forEach(a => { if (t > a) puff += Math.exp(-7 * (t - a)) * Math.min(1, (t - a) * 14); });
      p.sy *= 1 + 0.035 * inh * calm; p.head += (6 * inh + 5 * puff) * calm; p.headDY -= 3 * inh + 2 * puff; p.jaw += jawOf() * 0.5 * puff;
    });
    [0.48, 0.88, 1.28].forEach((a, i) => after(a, () => {
      const [x, y] = snoutAt(), k = sizeK(), R1 = (46 + 24 * i) * k, vx = rand(150, 210) * k, up = rand(210, 290);
      const c = el('ellipse', { fill: url('smokeRing') });
      spawn(c, 3, (u, nd) => {
        const e = easeOut(u), r = lerp(9 * k, R1, e);
        nd.setAttribute('cx', (x + 14 * k + vx * e).toFixed(1)); nd.setAttribute('cy', (y - up * u * u - 26 * e).toFixed(1));
        nd.setAttribute('rx', (r * (0.62 + 0.38 * u)).toFixed(1)); nd.setAttribute('ry', (r * (1 - 0.45 * u)).toFixed(1));
        nd.setAttribute('opacity', (0.95 * Math.min(1, u * 14) * (1 - u ** 3)).toFixed(3));
      });
      mist(3, 1.3);
    }));
    after(1.7, () => {
      const s0 = marks.smoke; parts.haze.removeAttribute('display'); placeHaze();
      anim(3.2, u => { marks.smoke = lerp(s0, 1, u); parts.haze.setAttribute('opacity', (0.75 * marks.smoke).toFixed(3)); });
    });
  }
  function placeHaze() {   // the smoke hangs along the top of what shows
    const [x0, y0, w, h] = seen(), k = Math.min(h, 900) / 900;
    marks.puffs.forEach((p, i) => { p.x = x0 + (i + 0.5) / marks.puffs.length * w; p.y = y0 + (70 + (i % 3) * 40) * k; p.n.setAttribute('rx', (0.17 * w + 60).toFixed(0)); p.n.setAttribute('ry', (78 * k + 20).toFixed(0)); });
  }

  // 🔥 Fire Breath: a deep breath, then a stream of fire into the pool: it glows, bubbles and steams, and cools later
  function powerBreath() {
    play(2.3, (u, p) => {
      const t = u * 2.3, inhale = t < 0.55 ? easeOut(t / 0.55) : 1 - easeOut(clamp((t - 0.55) / 0.2));
      const blow = t < 0.6 ? 0 : t < 0.75 ? easeOut((t - 0.6) / 0.15) : t < 1.85 ? 1 : 1 - easeOut((t - 1.85) / 0.45);
      p.head += (6 * inhale - 8 * blow) * calm; p.headDY -= 3 * inhale; p.jaw += jawOf() * 1.15 * blow + (blow ? 0.7 * Math.sin(t * 50) : 0);
      p.sy *= 1 + 0.045 * inhale * calm; p.sx *= 1 + 0.02 * inhale * calm; p.wing += -12 * inhale * calm;
    });
    after(0.62, () => {
      // the jet: three painted frames that take turns, from her mouth to the pool, following her head
      if (marks.jet) marks.jet.remove();
      const jet = marks.jet = el('g', {}, parts.fx), ims = JETS.map(([w, h], i) => el('image', { href: `${base}/fire/j${i}.webp${q}`, x: 0, y: -h / 2, width: w, height: h, opacity: 0 }, jet));
      const target = [Math.min(feetX() + clamp(0.3 * bodyW(), 60, 130), 800), FLOOR + 6], t0 = E.clock;
      anim(1.35, u => {
        const t = u * 1.35, [mx, my] = E.at(M.head, E.rigs[st.age].marks.mouth), dx = target[0] - mx, dy = target[1] - my, len = Math.hypot(dx, dy);
        const reach = easeOut(clamp(t / 0.22)), fade = clamp((1.35 - t) / 0.25), s = len * 1.12 / JETS[0][0], k = Math.floor(t * 15) % 3;
        jet.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${(Math.atan2(dy, dx) * 57.296).toFixed(1)}) scale(${(s * reach).toFixed(4)} ${(Math.max(s, 0.24 * sizeK()) * (0.9 + 0.12 * Math.sin(t * 40)) * reach).toFixed(4)})`);
        ims.forEach((n, i) => n.setAttribute('opacity', (fade * (i === k ? 1 : i === (k + 2) % 3 ? 0.4 : 0)).toFixed(2)));
      }, () => jet.remove());
      const flow = () => {
        if (E.clock - t0 > 1.1 || st.age < 0) return;
        const [mx, my] = E.at(M.head, E.rigs[st.age].marks.mouth), dx = target[0] - mx, dy = target[1] - my, len = Math.hypot(dx, dy), k = sizeK();
        for (let j = 0; j < 2; j++) {
          const a = Math.atan2(dy, dx) + rand(-0.2, 0.2), life = rand(0.36, 0.52), sp = len / life * rand(0.9, 1.05), hot = Math.random() < 0.4;
          const c = el('circle', { fill: url(hot ? 'fireHot' : 'fire') });
          spawn(c, life, (u, nd) => {
            const d = sp * u * life;
            nd.setAttribute('cx', (mx + Math.cos(a) * d).toFixed(1)); nd.setAttribute('cy', (my + Math.sin(a) * d - 16 * k * u * u).toFixed(1));
            nd.setAttribute('r', lerp(6 * k, (hot ? 18 : 30) * k, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (0.6 * (1 - u ** 3)).toFixed(3));
          });
        }
        if (Math.random() < 0.5) sparkle(target[0], target[1], 1, 90 * k, 0.6);
        after(0.03, flow);
      };
      flow();
      after(0.32, () => boil(target));
    });
  }
  function boil(at0) {
    const b0 = marks.boil; parts.boil.removeAttribute('display'); marks.boilUntil = E.clock + 24;
    anim(1.2, u => { marks.boil = lerp(b0, 1, easeOut(u)); });
    shake(0.4, 3); droplets(at0[0], at0[1], 0.7, 12); steam(at0[0], at0[1], 1.3, 7);
  }
  function bubble() {
    let x, y, n = 0; do { x = rand(460, 830); y = rand(764, 838); n++; } while (!inPool(x, y) && n < 20);
    const s = (0.6 + (y - 764) / 90) * rand(0.6, 1.2), c = el('ellipse', { cx: x.toFixed(1), fill: '#ffb24d', 'fill-opacity': 0.35, stroke: '#ffe9b0', 'stroke-width': 1.3 });
    spawn(c, rand(0.35, 0.6), (u, nd) => { const r = 9 * s * easeOut(u); nd.setAttribute('cy', (y - r * 0.5).toFixed(1)); nd.setAttribute('rx', r.toFixed(1)); nd.setAttribute('ry', (r * 0.75).toFixed(1)); nd.setAttribute('opacity', (0.9 * marks.boil * (u < 0.85 ? 1 : (1 - u) / 0.15)).toFixed(3)); }, parts.floorFx);
    sprites[sprites.length - 1].done = () => ripples(x, y, 0.1 * s, 1, 4);
  }

  // one little fire on the floor at (x, y), h cave px tall; it flickers in tick()
  function fire(x, y, h, front) {
    const i0 = Math.floor(rand(0, 4)), two = [[i0, Math.random() < 0.5 ? -1 : 1], [(i0 + 1 + Math.floor(rand(0, 3))) % 4, Math.random() < 0.5 ? -1 : 1]];
    const make = parent => {
      const g = el('g', {}, parent);   // two of the painted flames, one fading into the other and back
      return { g, im: two.map(([i, m]) => { const [w, h2] = FLAMES[i], s = 54 / h2; return el('image', { href: `${base}/fire/f${i}.webp${q}`, x: (-w / 2).toFixed(1), y: -h2, width: w, height: h2, transform: `translate(0 5) scale(${(m * s).toFixed(4)} ${s.toFixed(4)})` }, g); }) };
    };
    const holder = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, front ? parts.marksFront : parts.marksBack);
    el('ellipse', { rx: (0.75 * h).toFixed(1), ry: (0.16 * h).toFixed(1), fill: url('emberGlow'), opacity: 0.8 }, holder);
    const f = { nodes: [holder], g: make(holder), g2: null, h, k: 0, w: rand(7, 11), ph: rand(0, 6.3), wide: rand(0.85, 1.2) };
    if (inPool(x, y)) { const rh = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1 -1)` }, parts.reflectMarks); f.g2 = make(rh); f.nodes.push(rh); }
    return f;
  }
  function putOut(list) {
    const k0 = list.map(f => f.k);
    anim(0.8, u => list.forEach((f, i) => { f.k = k0[i] * (1 - easeIn(u)); }), () => list.forEach(f => { f.nodes.forEach(n => n.remove()); marks.fires = marks.fires.filter(g => g !== f); }));
  }

  // 🛡️ Flame Shield: she jumps and stomps; a wall of fire leaps up all round her, then burns low and stays
  function powerShield() {
    play(1.2, (u, p) => {
      const t = u * 1.2, up = t < 0.14 ? 0 : t < 0.42 ? easeOut((t - 0.14) / 0.28) : t < 0.5 ? 1 - easeIn((t - 0.42) / 0.08) : 0;
      const crouch = Math.max(0, 1 - Math.abs(t - 0.08) / 0.09), ld = Math.max(0, 1 - Math.abs(t - 0.54) / 0.1);
      p.hop += 34 * up * calm; p.head += 5 * up * calm; p.wing += (-26 * up - 16 * (t > 0.55 ? Math.sin(Math.PI * clamp((t - 0.55) / 0.65)) : 0)) * calm;
      p.sy *= 1 - (0.05 * crouch + 0.08 * ld) * calm; p.sx *= 1 + (0.03 * crouch + 0.05 * ld) * calm;
      p.jaw += jawOf() * 0.8 * Math.max(0, 1 - Math.abs(t - 0.7) / 0.35);
    });
    after(0.5, () => {
      land(1.3); shake(0.35, 5);
      if (marks.fires.length) putOut(marks.fires.slice());
      const x0 = feetX(), W0 = bodyW(), H = height(), rx = 0.5 * W0 + 36 * sizeK(), ry = 0.085 * W0 + 10 * sizeK();
      const heat = el('ellipse', { cx: x0 - 0.1 * W0, cy: FLOOR - 0.3 * H, fill: url('flash') });
      spawn(heat, 1.5, (u, nd) => { nd.setAttribute('rx', (0.75 * W0).toFixed(1)); nd.setAttribute('ry', (0.6 * H).toFixed(1)); nd.setAttribute('opacity', (0.32 * Math.sin(Math.PI * Math.min(1, u * 1.4) ** 0.6)).toFixed(3)); }, parts.marksBack);
      [-172, -150, -128, -106, -84, -62, -38, -14, 6, 22, 40, 64, 116, 142, 160].forEach((d, i) => after(Math.abs(d + 90) / 90 * 0.12 + 0.02, () => {
        const a = (d + rand(-6, 6)) * Math.PI / 180, x = x0 - 0.06 * W0 + rx * Math.cos(a), y = FLOOR + ry * Math.sin(a) + 3, near = clamp((y - FLOOR + ry) / (2 * ry));
        const f = fire(x, y, (0.75 + 0.45 * near) * (d === 64 || d === 116 ? 0.6 : 1) * rand(0.85, 1.15) * (26 + 0.075 * H), near > 0.5); marks.fires.push(f);
        const tall = (d === 64 || d === 116 ? 1.3 : 2.1 + 0.9 * (1 - near)) * rand(0.9, 1.15);
        anim(2.1, u => { const t = u * 2.1; f.k = t < 0.22 ? tall * back(t / 0.22) : t < 1.35 ? tall : lerp(tall, 1, easeOut((t - 1.35) / 0.75)); });
        if (i % 3 === 0) sparkle(x, y - 40, 4, 90, 0.7);
        touch(x, 0.4 * sizeK(), 0.4);
      }));
    });
  }

  // 💥 Inferno Blast: she rears up white-hot; a blast, the cave shakes, lava cracks race out over the floor, fire
  // bursts up out of them, and embers rise all round
  function powerInferno() {
    play(3.4, (u, p) => {
      const t = u * 3.4, rear = t < 0.6 ? easeOut(t / 0.6) : t < 2.3 ? 1 : 1 - easeOut((t - 2.3) / 1.1);
      p.hop += 20 * rear * calm; p.head += 9 * rear * calm; p.headDY -= 6 * rear; p.wing += -32 * rear * calm; p.sy *= 1 + 0.03 * rear * calm;
      p.jaw += jawOf() * 1.3 * (t < 0.55 ? 0 : t < 0.7 ? (t - 0.55) / 0.15 : t < 2.0 ? 1 : 1 - clamp((t - 2.0) / 0.4));
    });
    anim(1.6, u => { st.glow = 0.85 * (u < 0.35 ? easeOut(u / 0.35) : 1 - easeIn((u - 0.35) / 0.65)); });
    after(0.6, () => {
      const [hx, hy] = heart(), H = height(), x0 = feetX();
      const fl = el('circle', { cx: hx, cy: hy, fill: url('flash') });
      spawn(fl, 0.9, (u, nd) => { nd.setAttribute('r', lerp(40, H * 1.9, easeOut(u)).toFixed(1)); nd.setAttribute('opacity', (1 - u).toFixed(3)); });
      [0, 0.18].forEach(d => after(d, () => {
        const ring = el('ellipse', { cx: x0, cy: FLOOR + 4, fill: 'none', stroke: '#ffc56b', 'stroke-width': 4 });
        spawn(ring, 1.1, (u, nd) => { const r = lerp(30, 900, easeOut(u)); nd.setAttribute('rx', r.toFixed(1)); nd.setAttribute('ry', (r * 0.14).toFixed(1)); nd.setAttribute('opacity', (0.85 * (1 - u)).toFixed(3)); }, parts.floorFx);
      }));
      shake(0.8, 9); land(1.4); sparkle(hx, hy, 26, H, 1.3);
      parts.lava.removeAttribute('display'); parts.lavaMove.setAttribute('transform', `translate(${(x0 - NEST).toFixed(1)} 0)`); parts.lavaMove.setAttribute('clip-path', url('lavaReveal'));
      parts.lavaReveal.setAttribute('cx', NEST); parts.lavaReveal.setAttribute('cy', FLOOR); placeFrame();
      anim(1.6, u => { parts.lavaReveal.setAttribute('r', lerp(0, 1100, easeOut(u)).toFixed(1)); marks.lava = Math.max(marks.lava, easeOut(clamp(u * 2))); marks.frame = 0.95 * easeOut(clamp(u * 1.5)); },
        () => { parts.lavaMove.removeAttribute('clip-path'); anim(1.4, u => { marks.frame = lerp(0.95, 0.55, u); }); });
      const [sx, , sw] = seen();
      [-0.62, 0.66, -0.95, 0.98, -0.4, 1.3].forEach((d, i) => after(0.25 + i * 0.16, () => geyser(clamp(x0 + d * (0.55 * bodyW() + 130), sx + 30, sx + sw - 30), FLOOR + rand(-22, 34), rand(3.6, 5.4) * (0.7 + 0.3 * sizeK()))));
      after(0.5, () => rise(3.4));
    });
  }
  function geyser(x, y, k) {   // a column of fire out of a crack, and gone
    const f = fire(x, y, 46, y > FLOOR); marks.fires.push(f); shake(0.2, 3); sparkle(x, y - 60, 7, 150, 0.9);
    anim(1.1, u => { f.k = k * (u < 0.25 ? back(u / 0.25) : 1 - easeIn((u - 0.25) / 0.75)); }, () => { f.nodes.forEach(n => n.remove()); marks.fires = marks.fires.filter(g => g !== f); });
  }
  function rise(dur) {   // embers float up through the whole cave
    const [x0, y0, w, h] = seen();
    for (let i = 0; i < 54; i++) after(rand(0, dur * 0.7), () => {
      const x = rand(x0, x0 + w), y = y0 + h * rand(0.55, 1), sp = rand(70, 170), life = rand(2, 3.6), dr = rand(-40, 60), sz = rand(1.3, 3.6), c = el('circle', { r: sz.toFixed(1), fill: pick(['#ffb347', '#ff7a1f', '#ffe08a', '#ff5a14']) });
      spawn(c, life, (u, nd) => { const t = u * life; nd.setAttribute('transform', `translate(${(x + dr * u + 9 * Math.sin(t * 2.6)).toFixed(1)} ${(y - sp * t).toFixed(1)})`); nd.setAttribute('opacity', (0.95 * Math.min(1, u * 6) * (1 - u) * (0.75 + 0.25 * Math.sin(t * 13))).toFixed(3)); });
    });
  }
  function placeFrame() {
    const [x0, y0, w, h] = seen();
    Object.entries({ x: x0 - 4, y: y0 - 4, width: w + 8, height: h + 8 }).forEach(([k, v]) => parts.heatFrame.setAttribute(k, v));
  }
  return {
    names: POWER_OF,
    run: { spark: powerSpark, smoke: powerSmoke, breath: powerBreath, shield: powerShield, inferno: powerInferno },
    secs: { spark: 1.6, smoke: 2.3, breath: 2.5, shield: 2.4, inferno: 3.6 },   // seconds she is busy
    defs: `
      <radialGradient id="${P}emberGlow"><stop offset="0" stop-color="#ffb347" stop-opacity=".95"/><stop offset=".4" stop-color="#ff5a14" stop-opacity=".45"/><stop offset="1" stop-color="#ff3d00" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}steam"><stop offset="0" stop-color="#ffe9d6" stop-opacity=".7"/><stop offset=".6" stop-color="#d9b8a2" stop-opacity=".25"/><stop offset="1" stop-color="#d9b8a2" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}smokeRing"><stop offset=".4" stop-color="#b9a99f" stop-opacity="0"/><stop offset=".66" stop-color="#cfc0b6" stop-opacity=".8"/><stop offset=".8" stop-color="#a5958c" stop-opacity=".55"/><stop offset="1" stop-color="#8a7a72" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}haze"><stop offset="0" stop-color="#8d7c74" stop-opacity=".62"/><stop offset=".55" stop-color="#6b5a53" stop-opacity=".34"/><stop offset="1" stop-color="#5a4a44" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}fire"><stop offset="0" stop-color="#ffd257" stop-opacity=".95"/><stop offset=".4" stop-color="#ff8a1e" stop-opacity=".8"/><stop offset=".75" stop-color="#e83a08" stop-opacity=".35"/><stop offset="1" stop-color="#b81f00" stop-opacity="0"/></radialGradient>
      <radialGradient id="${P}fireHot"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffdf70" stop-opacity=".9"/><stop offset="1" stop-color="#ff9a1e" stop-opacity="0"/></radialGradient>
      <linearGradient id="${P}boil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc24a" stop-opacity=".85"/><stop offset="1" stop-color="#ff5a10" stop-opacity=".8"/></linearGradient>
      <radialGradient id="${P}heatFrame" cx=".5" cy=".42" r=".72"><stop offset=".56" stop-color="#ff5a14" stop-opacity="0"/><stop offset=".84" stop-color="#ff5a14" stop-opacity=".3"/><stop offset="1" stop-color="#ffb13b" stop-opacity=".62"/></radialGradient>
      <clipPath id="${P}lavaReveal"><circle cx="0" cy="0" r="0"/></clipPath>
      <clipPath id="${P}rock"><path clip-rule="evenodd" d="M-2000 -2000 H4000 V3000 H-2000 Z ${PUDDLE}"/></clipPath>`,
    // drawn between the floor and her
    build() {
      parts.lavaReveal = svg.querySelector(`#${P}lavaReveal circle`);
      parts.lava = el('g', { display: 'none', 'clip-path': url('rock') }, svg);   // the cracks run round the pool, not over the water
      parts.lavaMove = el('g', {}, parts.lava);
      const [lx, ly, lw, lh] = LAVA;   // the cracks, baked into one picture (seven wide strokes a frame halved Safari's speed)
      el('image', { href: `${base}/fire/lava.webp${q}`, x: lx, y: ly, width: lw, height: lh }, parts.lavaMove);
      parts.boil = el('g', { display: 'none', mask: url('puddle'), opacity: 0 }, svg);
      el('path', { d: PUDDLE, fill: url('boil') }, parts.boil);
      parts.haze = el('g', { display: 'none', opacity: 0 }, svg);
      marks.puffs = Array.from({ length: 7 }, (_, i) => ({ n: el('ellipse', { fill: url('haze') }, parts.haze), x: 0, y: 0, w: rand(0.12, 0.3), ph: i * 1.7 }));
      parts.heatFrame = el('rect', { fill: url('heatFrame'), opacity: 0 }, svg);
    },
    clear() {
      if (marks.jet) { marks.jet.remove(); marks.jet = null; }
      marks.embers.forEach(e => e.g.remove()); marks.embers.length = 0;
      marks.fires.forEach(f => f.nodes.forEach(n => n.remove())); marks.fires = [];
      Object.assign(marks, { boil: 0, boilUntil: 0, smoke: 0, lava: 0, frame: 0 });
      ['boil', 'haze', 'lava'].forEach(k => { if (parts[k]) { parts[k].setAttribute('display', 'none'); } });
      if (parts.heatFrame) parts.heatFrame.setAttribute('opacity', 0);
    },
    tick() {
      const t = E.clock;
      marks.embers.forEach(e => e.g.setAttribute('opacity', (0.62 + 0.38 * Math.sin(t * e.w + e.ph)).toFixed(2)));
      marks.fires.forEach(f => {
        const s = f.h / 46 * f.k, sy = s * (0.88 + 0.13 * Math.sin(t * f.w + f.ph) + 0.07 * Math.sin(t * f.w * 2.3)), sx = Math.sqrt(Math.max(0, s) * f.h / 46) * f.wide * (1 + 0.06 * Math.sin(t * f.w * 1.4 + 1));
        const mix = 0.5 + 0.5 * Math.sin(t * f.w * 0.9 + f.ph * 2), tr = `skewX(${(5 * Math.sin(t * f.w * 0.6 + f.ph)).toFixed(1)}) scale(${sx.toFixed(3)} ${Math.max(0, sy).toFixed(3)})`;
        [f.g, f.g2].forEach(n => { if (!n) return; n.g.setAttribute('transform', tr); n.im[0].setAttribute('opacity', Math.min(1, 1.5 - mix).toFixed(2)); n.im[1].setAttribute('opacity', Math.min(1, 0.35 + mix).toFixed(2)); });
      });
      if (marks.boil > 0) {
        parts.boil.setAttribute('opacity', (marks.boil * (0.52 + 0.1 * Math.sin(t * 2.3))).toFixed(3));
        if (marks.boil > 0.3 && t > marks.nextBubble) { bubble(); marks.nextBubble = t + rand(0.08, 0.26); }
        if (marks.boil > 0.3 && t > marks.nextSteam) { steam(rand(480, 800), rand(775, 800), rand(0.6, 1), 1); marks.nextSteam = t + rand(0.3, 0.7); }
        if (marks.boilUntil && t > marks.boilUntil) { marks.boilUntil = 0; anim(4, u => { marks.boil = 1 - u; }, () => { marks.boil = 0; parts.boil.setAttribute('display', 'none'); }); }
      }
      if (marks.smoke > 0) marks.puffs.forEach(p => { p.n.setAttribute('cx', (p.x + 26 * Math.sin(t * p.w + p.ph)).toFixed(1)); p.n.setAttribute('cy', (p.y + 7 * Math.sin(t * p.w * 1.7 + p.ph)).toFixed(1)); });
      if (marks.lava > 0) { parts.lava.setAttribute('opacity', (marks.lava * (0.84 + 0.16 * Math.sin(t * 2.1))).toFixed(3)); parts.heatFrame.setAttribute('opacity', (marks.frame * (0.92 + 0.08 * Math.sin(t * 3.1))).toFixed(3)); }
    },
    view() { if (parts.heatFrame) { placeFrame(); placeHaze(); } },
    crust: () => false,
    dim: () => 0.35 * marks.boil,
    swirl() { if (marks.fires.length) putOut(marks.fires.slice()); },   // she comes out bigger: the ring of fire goes out
  };
}

export const EMBER = {
  id: 'ember', label: 'Ember Drake', FLOOR, NEST, TAIL_ROOM: 262, WET: [452, 822], PUDDLE, PUDDLE_BOX, AGES, GROW,
  WORLD: { x0: 262, y0: 132, x1: 930, y1: 800 },
  shadeX: 1,       // the light comes from the lava behind her on the left: shadows fall to the right
  farWing: -0.6,   // she shows both sides: the far wing opens the other way
  reflect: 0.5,
  early: ['lava', 'f0', 'f1', 'f2', 'f3', 'j0', 'j1', 'j2'].map(f => `fire/${f}.webp`),
  C: {
    pool: '#ff8a3a', puff: ['#d8c8bd', '#8f7d73'], dust: ['#c79a7a', '#7d5a48'], flash: ['#fffbe6', '#ffc85a', '#ff7a1e'],
    ring: ['#ffffff', '#ffd98a', '#ff9a3a', '#ff5a14'], shade: '#080201', contact: '#060100', dark: '#060302', maw: ['#260806', '#b03a18'], fang: ['#fff6e6', '#c9a98a'],
    ball: ['#fff3d6', '#ff8a2e'], halo: '#ffa84d', ink: '#4a1405', star: ['#fff0b8', '#ffc04d'], glint: ['#ffd98a', '#ffb347'], ripple: '#ffcf96', drop: ['#ffb061', '#ffd9a0'],
    dot: ['#ff6a1a', '#ffa229', '#ffd36b', '#ff4310'], swirlStar: ['#fff0b8', '#ffc04d'],
  },
  powers: emberPowers,
};
