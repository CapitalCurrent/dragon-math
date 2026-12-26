// Ember's Inferno Blast leaves glowing cracks in the rock. This draws them once (a transparent picture, 1.5 px per cave px).
//   node lava_bake.js <out.png>     prints LAVA = [x, y, w, h] for src/puppet/ember.js
const { chromium } = require('playwright');
const NEST = 640, FLOOR = 790, seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// cracks in the rock: jagged stems with a branch here and there, flattened into the floor. all = every crack;
// hot = only the first part of each stem, so the white heat thins out toward the ends
function crackPath() {
  const rnd = seeded(91225); let hot = '';
  const arm = (x, y, a, len, depth) => {
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`, ang = a, side = ''; const n = Math.max(3, Math.round(len / 19));
    for (let i = 1; i <= n; i++) {
      ang = a + (rnd() - 0.5) * 2; const s = len / n * (0.7 + rnd() * 0.6);
      x += Math.cos(ang) * s; y += Math.sin(ang) * s * 0.3; d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
      if (depth && i === Math.ceil(n * 0.55)) hot += d;
      if (depth && i > 1 && i < n && rnd() < 0.3) side += arm(x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.7), len * 0.36, 0);
    }
    return d + side;
  };
  const all = [0.02, 0.5, 1.0, 1.75, 2.35, 2.85, 3.25, -0.4, -2.6].map(a => arm(NEST + Math.cos(a) * 40, FLOOR + 6 + Math.sin(a) * 12, a, 260 + rnd() * 260, 1)).join('');
  return { all, hot };
}
const c2 = crackPath(), box = [NEST - 560, FLOOR - 120, 1120, 240];
const paths = [['#ff3a00', 26, 0.10, c2.all], ['#ff3a00', 13, 0.2, c2.all], ['#1a0402', 7.5, 0.8, c2.all], ['#e83200', 4.6, 0.95, c2.all], ['#ff7a14', 2.4, 0.95, c2.all], ['#ffb93d', 3.4, 0.9, c2.hot], ['#fff2bd', 1.4, 0.9, c2.hot]].map(([c, w, o, d]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linejoin="round" stroke-linecap="round"${w > 10 ? ' filter="url(#b)"' : ''}/>`).join('');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: box[2], height: box[3] }, deviceScaleFactor: 1.5 });
  await p.setContent(`<body style="margin:0;background:transparent"><svg width="${box[2]}" height="${box[3]}" viewBox="${box.join(' ')}"><filter id="b" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>${paths}</svg>`);
  await p.screenshot({ path: process.argv[2], omitBackground: true }); await b.close(); console.log('LAVA =', JSON.stringify(box));
})();
