import { dragonCamera, toScreen, FROST_WORLD as WORLD, CAVE_W, CAVE_H } from './camera';

const inside = (cam, stage) => {
  const [l, t] = toScreen(cam, [WORLD.x0, WORLD.y0]);
  const [r, b] = toScreen(cam, [WORLD.x1, WORLD.y1]);
  return l >= stage.l - 0.5 && r <= stage.r + 0.5 && t >= stage.t - 0.5 && b <= stage.b + 0.5;
};

describe('the Frost Wing camera', () => {
  test('desktop: the same framing as every other dragon (the painting fills the screen)', () => {
    const stage = { l: 0, t: 86, r: 872, b: 900 };
    const c = dragonCamera(1440, 900, stage);
    expect(c.covers).toBe(true);
    expect(c.vb.map(v => Math.round(v))).toEqual([80, 0, 1440, 900]);
    expect(inside(c, stage)).toBe(true);
  });

  test('a phone held upright: zoomed so she fits the band above the question, feet on its bottom edge', () => {
    const stage = { l: 16, t: 60, r: 374, b: 360 };
    const c = dragonCamera(390, 844, stage);
    expect(c.covers).toBe(false);   // the painting ends above the question; its edges fade out
    expect(inside(c, stage)).toBe(true);
    expect(toScreen(c, [0, WORLD.y1])[1]).toBeCloseTo(stage.b, 3);
  });

  test('she stays inside the space she is given at every screen size', () => {
    for (let W = 320; W <= 2560; W += 160) {
      for (let H = 360; H <= 1440; H += 120) {
        const row = W > H;
        const stage = row ? { l: 0, t: 70, r: W * 0.55, b: H } : { l: 16, t: 70, r: W - 16, b: Math.max(200, H * 0.42) };
        const c = dragonCamera(W, H, stage);
        expect(inside(c, stage)).toBe(true);
        if (c.covers) {   // a covering view never shows past the painting
          expect(c.vb[0]).toBeGreaterThanOrEqual(-0.5);
          expect(c.vb[1]).toBeGreaterThanOrEqual(-0.5);
          expect(c.vb[0] + c.vb[2]).toBeLessThanOrEqual(CAVE_W + 0.5);
          expect(c.vb[1] + c.vb[3]).toBeLessThanOrEqual(CAVE_H + 0.5);
        }
      }
    }
  });
});
