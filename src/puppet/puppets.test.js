import fs from 'fs';
import path from 'path';
import { SPANS, ageFor, growAt, heightAbove, puddlePoints } from './puppetMath';
import { assetList } from './dragonPuppet';
import { FROST } from './frost';
import { EMBER } from './ember';
import { DRAGON_LIST } from '../data/dragons';

describe.each([['frost', FROST], ['ember', EMBER]])('%s', (id, D) => {
const { GROW, PUDDLE, PUDDLE_BOX } = D;
const grow = (i, n) => growAt(GROW, i, n);
// her four rigs, as the game serves them (public/<dragon>)
const rigs = ['a1', 'a2', 'a3', 'a4'].map(a =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'public', id, a, 'rig.json'), 'utf8')));
const eye = (i, n) => heightAbove(rigs[i], grow(i, n), rigs[i].marks.eye);

describe('growth (Ryan 12/19: grow a little every answer, never shrink at a swirl)', () => {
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

  test('a swirl changes how she looks, not how big she is', () => {
    [6, 11, 17].forEach(n => {
      const i = ageFor(n);
      const before = eye(i - 1, n), after = eye(i, n);   // the old age grown to n inside the swirl, the new one at n
      expect(Math.abs(after / before - 1)).toBeLessThan(0.06);
    });
  });

  test('she hatches small (the baby fits where the egg was) and ends fully grown', () => {
    const baby = heightAbove(rigs[0], grow(0, 3), [rigs[0].bbox[0], rigs[0].bbox[1]], false);
    const egg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'public', id, 'egg', 'egg.json'), 'utf8'));
    expect(baby).toBeLessThan((egg.es || 0.75) * (egg.es ? 400 : 300));   // how tall the egg stands, cave px
    expect(eye(3, 20) / eye(0, 3)).toBeGreaterThan(3);
  });

  test('her colour only ever gets deeper', () => {
    let last = -1;
    for (let n = 3; n <= 20; n += 0.25) {
      const t = grow(ageFor(Math.floor(n)), n).tint;
      expect(t).toBeGreaterThanOrEqual(last - 1e-9);
      last = t;
    }
  });
});

describe('on the cave floor (Ryan 12/24: the egg and nest looked like they floated above the puddle)', () => {
  const frost = path.join(__dirname, '..', '..', 'public', id);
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
    // the reflection starts inside the pile's own rows (where its stones touch), not below the floor line
    const floor = egg.floor || 395;
    expect(r.y).toBeGreaterThan(f.y);
    expect(r.y).toBeLessThan(floor);
    expect(egg.reflect.back_line).toBeGreaterThan(floor - 56);   // below the back stones' bottoms ...
    expect(egg.reflect.back_line).toBeLessThan(floor);      // ... above the floor line
  });
  test('every picture the engine asks for is there (the puddle mask included), and the mask box fits the puddle', () => {
    assetList(JSON.parse(fs.readFileSync(path.join(frost, 'egg', 'egg.json'), 'utf8')), rigs, D)
      .forEach(a => expect([a, fs.existsSync(path.join(frost, a))]).toEqual([a, true]));
    const pts = puddlePoints(PUDDLE);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    expect(PUDDLE_BOX).toEqual({ x: Math.floor(Math.min(...xs)) - 12, y: Math.floor(Math.min(...ys)) - 12,
      w: Math.ceil(Math.max(...xs)) - Math.floor(Math.min(...xs)) + 24, h: Math.ceil(Math.max(...ys)) - Math.floor(Math.min(...ys)) + 24 });
  });
});

describe('her powers', () => {
  test('every skill the game gives her has its own power', () => {
    const skills = DRAGON_LIST.find(d => d.id === id).skills.map(k => k.name);
    const pw = D.powers({});
    skills.forEach(k => expect([k, typeof pw.run[pw.names[k]], pw.secs[pw.names[k]] > 1]).toEqual([k, 'function', true]));
    expect(new Set(skills.map(k => pw.names[k])).size).toBe(5);
  });
  test('the camera keeps her whole at answer 20', () => {
    const r = rigs[3], s = grow(3, 20).size, ax = Math.max(D.NEST, D.TAIL_ROOM + (r.bbox[2] - r.feet[0]) * s);
    expect(ax - (r.bbox[2] - r.feet[0]) * s).toBeGreaterThanOrEqual(D.WORLD.x0);
    expect(ax + (r.feet[0] - r.bbox[0]) * s).toBeLessThanOrEqual(D.WORLD.x1);
    expect(D.FLOOR - (r.feet[1] - r.bbox[1]) * s).toBeGreaterThan(D.WORLD.y0);
  });
});
});
