import fs from 'fs';
import path from 'path';
import { GROW, SPANS, ageFor, grow, heightAbove, assetList, PUDDLE, PUDDLE_BOX } from './frostPuppet';

// her four rigs, as the game serves them (public/frost)
const rigs = ['a1', 'a2', 'a3', 'a4'].map(a =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'frost', a, 'rig.json'), 'utf8')));
const eye = (i, n) => heightAbove(rigs[i], grow(i, n), rigs[i].marks.eye);

describe('Frost Wing growth (Ryan 12/19: grow a little every answer, never shrink at a swirl)', () => {
  test('answers 1-2 are the egg, 3 hatches the baby, swirls at 6, 11 and 17', () => {
    expect([0, 1, 2].map(ageFor)).toEqual([-1, -1, -1]);
    expect([3, 5, 6, 10, 11, 16, 17, 20].map(ageFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(SPANS.map(s => s[0])).toEqual([3, 6, 11, 17]);
  });

  test('every age has a row for each of its answers plus the swirl answer', () => {
    GROW.forEach((G, i) => {
      const end = i < 3 ? SPANS[i + 1][0] : 20;
      expect(G.n0).toBe(SPANS[i][0]);
      expect(G.rows.length).toBe(end - G.n0 + 1);
      G.rows.forEach(r => expect(r).toHaveLength(8));
    });
  });

  test('her eye climbs every answer, by about the same step (7.5 %)', () => {
    let prev = null;
    for (let n = 3; n <= 20; n++) {
      const h = eye(ageFor(n), n);
      if (prev) {
        expect(h / prev).toBeGreaterThan(1.03);
        expect(h / prev).toBeLessThan(1.13);
      }
      prev = h;
    }
  });

  test('a frost swirl changes how she looks, not how big she is', () => {
    [6, 11, 17].forEach(n => {
      const i = ageFor(n);
      const before = eye(i - 1, n), after = eye(i, n);   // the old age grown to n inside the swirl, the new one at n
      expect(Math.abs(after / before - 1)).toBeLessThan(0.06);
    });
  });

  test('she hatches small (the baby fits where the egg was) and ends fully grown', () => {
    const baby = heightAbove(rigs[0], grow(0, 3), [rigs[0].bbox[0], rigs[0].bbox[1]], false);
    expect(baby).toBeLessThan(0.75 * 300);   // the egg stands 300 cave px tall
    expect(eye(3, 20) / eye(0, 3)).toBeGreaterThan(3);
  });

  test('her blue only ever gets deeper', () => {
    let last = -1;
    for (let n = 3; n <= 20; n += 0.25) {
      const t = grow(ageFor(Math.floor(n)), n).tint;
      expect(t).toBeGreaterThanOrEqual(last - 1e-9);
      last = t;
    }
  });
});

describe('Frost Wing on the cave floor (Ryan 12/24: the egg and nest looked like they floated above the puddle)', () => {
  const frost = path.join(__dirname, '..', '..', 'public', 'frost');
  test('the nest and her feet have water lines, and the pictures are there', () => {
    const egg = JSON.parse(fs.readFileSync(path.join(frost, 'egg', 'egg.json'), 'utf8'));
    expect(egg.parts.pile_wet).toBeTruthy();
    expect(fs.existsSync(path.join(frost, 'egg', 'pile_wet.webp'))).toBe(true);
    rigs.forEach((r, i) => {
      expect(r.wet).toEqual(r.parts.base);   // drawn with her body, over the base picture's own box
      expect(fs.existsSync(path.join(frost, `a${i + 1}`, 'feet_wet.webp'))).toBe(true);
    });
  });
  // Ryan 12/25: "there should be no gap between the bottom of the rock nest and the reflection of it in the water"
  test('the nest meets its reflection: the front stones flip about their own contact, the rest about the nest middle', () => {
    const egg = JSON.parse(fs.readFileSync(path.join(frost, 'egg', 'egg.json'), 'utf8'));
    const r = egg.parts.pile_front_r, f = egg.parts.pile_front;
    expect(r).toBeTruthy();
    expect(fs.existsSync(path.join(frost, 'egg', 'pile_front_r.webp'))).toBe(true);
    // the reflection starts inside the pile's own rows (where its stones touch), not below the floor line (egg px 395)
    expect(r.y).toBeGreaterThan(f.y);
    expect(r.y).toBeLessThan(395);
    expect(egg.reflect.back_line).toBeGreaterThan(339);   // below the back stones' bottoms ...
    expect(egg.reflect.back_line).toBeLessThan(395);      // ... above the floor line
  });
  test('every picture the engine asks for is there (the puddle mask included), and the mask box fits the puddle', () => {
    assetList(JSON.parse(fs.readFileSync(path.join(frost, 'egg', 'egg.json'), 'utf8')), rigs)
      .forEach(a => expect([a, fs.existsSync(path.join(frost, a))]).toEqual([a, true]));
    const pts = [...PUDDLE.matchAll(/[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    expect(PUDDLE_BOX).toEqual({ x: Math.floor(Math.min(...xs)) - 12, y: Math.floor(Math.min(...ys)) - 12,
      w: Math.ceil(Math.max(...xs)) - Math.floor(Math.min(...xs)) + 24, h: Math.ceil(Math.max(...ys)) - Math.floor(Math.min(...ys)) + 24 });
  });
});
