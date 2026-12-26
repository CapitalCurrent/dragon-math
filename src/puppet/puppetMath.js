// Shared by every puppet dragon: the ages' answers, small 2D maths, how a growth table is read.

// the answers each age lasts; 6, 11 and 17 are the swirls. Answers 1-2 crack the egg, 3 hatches her.
export const SPANS = [[3, 5], [6, 10], [11, 16], [17, 20]];
export const ageFor = n => { for (let i = 3; i >= 0; i--) if (n >= SPANS[i][0]) return i; return -1; };
const KEYS = ['size', 'ws', 'hs', 'ts', 'as', 'sx', 'sy', 'tint'];

// ---- 2D matrices [a b c d e f] ----
export const mul = (m, n) => [m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1], m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3], m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5]];
export const T = (x, y) => [1, 0, 0, 1, x, y];
export const S = (x, y = x) => [x, 0, 0, y, 0, 0];
export const R = d => { const r = d * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
export const about = (m, p) => mul(mul(T(p[0], p[1]), m), T(-p[0], -p[1]));
export const at = (m, p) => [m[0]*p[0]+m[2]*p[1]+m[4], m[1]*p[0]+m[3]*p[1]+m[5]];
export const css = m => 'matrix(' + m.map(v => +v.toFixed(4)).join(' ') + ')';
export const lerp = (a, b, u) => a + (b - a) * u;
export const clamp = (u, a = 0, b = 1) => Math.min(b, Math.max(a, u));
export const easeOut = u => 1 - (1 - u) ** 3;
export const easeIn = u => u * u;
export const back = u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;   // overshoots a little, then settles: a "puff"
export const rand = (a, b) => a + Math.random() * (b - a);

// her growth at answer nv of age i (a fraction while she is growing; a little past the ends for the overshoot)
export function growAt(GROW, i, nv) {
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
export const puddlePoints = d => [...d.matchAll(/[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);
export function inside(PUDDLE_PTS, x, y) {   // is (x, y) inside the painted puddle?
  let hit = false;
  for (let i = 0, j = PUDDLE_PTS.length - 1; i < PUDDLE_PTS.length; j = i++) {
    const [xi, yi] = PUDDLE_PTS[i], [xj, yj] = PUDDLE_PTS[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
// a repeatable random (the frost ferns look the same every time)
export const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const STAR = 'M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z';
// one of a list of colours (or the one colour)
export const pick = c => (Array.isArray(c) ? c[Math.floor(Math.random() * c.length)] : c);
