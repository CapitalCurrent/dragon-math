// Where the cave shows on screen, for a puppet dragon.
//
// The cave painting is 1600 x 900 cave px. Her whole world - the grown-up at answer 20 from tail tip to
// snout, antlers to the splashes under her feet - is WORLD (each dragon has her own: frost.js, ember.js). It must stay on screen inside `stage`, the
// part of the screen the game leaves for her (screen px: l, t, r, b), with nothing of the game on top.
//
// 1. COVER: the same framing every other dragon gets (the painting fills the whole screen), slid as far as
//    the painting allows so that WORLD sits inside the stage. Wide screens (desktop, iPad sideways) get this.
// 2. FIT: when cover cannot keep her inside the stage (a phone held upright: the stage is a short band above
//    the question), the cave is zoomed so WORLD just fits the stage, her feet on the stage's bottom edge.
//    The painting then ends somewhere on the screen; its edges fade into the dark of the cave.

export const CAVE_W = 1600;
export const CAVE_H = 900;
export const FROST_WORLD = { x0: 236, y0: 132, x1: 904, y1: 800 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function dragonCamera(W, H, stage, { cover = true, world: WORLD = FROST_WORLD } = {}) {
  const ww = WORLD.x1 - WORLD.x0, wh = WORLD.y1 - WORLD.y0;
  if (cover) {
    const s = Math.max(W / CAVE_W, H / CAVE_H);
    const vw = W / s, vh = H / s;
    // the left edge of the view (cave px) must keep the painting on the whole screen and WORLD in the stage
    const xA = Math.max(0, WORLD.x1 - stage.r / s), xB = Math.min(CAVE_W - vw, WORLD.x0 - stage.l / s);
    const yA = Math.max(0, WORLD.y1 - stage.b / s), yB = Math.min(CAVE_H - vh, WORLD.y0 - stage.t / s);
    if (xA <= xB + 0.5 && yA <= yB + 0.5) {
      const X0 = clamp((CAVE_W - vw) / 2, xA, Math.max(xA, xB));
      const Y0 = clamp((CAVE_H - vh) / 2, yA, Math.max(yA, yB));
      return { vb: [X0, Y0, vw, vh], s, covers: true };
    }
  }
  const sw = Math.max(1, stage.r - stage.l), sh = Math.max(1, stage.b - stage.t);
  const s = Math.min(sw / ww, sh / wh);
  const vw = W / s, vh = H / s;
  const X0 = (WORLD.x0 + WORLD.x1) / 2 - ((stage.l + stage.r) / 2) / s;
  const Y0 = WORLD.y1 - stage.b / s;
  const covers = X0 >= -0.5 && Y0 >= -0.5 && X0 + vw <= CAVE_W + 0.5 && Y0 + vh <= CAVE_H + 0.5;
  return { vb: [X0, Y0, vw, vh], s, covers };
}

// cave px -> screen px, and back, for a camera
export const toScreen = (cam, [x, y]) => [(x - cam.vb[0]) * cam.s, (y - cam.vb[1]) * cam.s];
export const toCave = (cam, [x, y]) => [cam.vb[0] + x / cam.s, cam.vb[1] + y / cam.s];
