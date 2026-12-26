// Plays a whole round of a puppet dragon in the real game and checks her at every answer, on 8 screen sizes.
// EGG=<0 ember, 1 frost, ...> node round_walk.js <url> <outDir> <chromium|webkit> [phone,se,max,phoneL,ipad,ipadL,desk,laptop]
// Needs NODE_PATH = the global node_modules (playwright). phoneL fails on the known sideways-phone layout.
const { chromium, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');
const [, , URL = 'http://127.0.0.1:3010/', OUT = 'fgwalk', ENGINE = 'chromium', ONLY = ''] = process.argv;
const engine = ENGINE === 'webkit' ? webkit : chromium;
const SIZES = [
  { tag: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { tag: 'se', viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { tag: 'max', viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { tag: 'phoneL', viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { tag: 'ipad', viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { tag: 'ipadL', viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { tag: 'desk', viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
  { tag: 'laptop', viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
].filter(s => !ONLY || ONLY.split(',').includes(s.tag));
const SHOTS = new Set((process.env.SHOTS || '0,1,3,5,6,10,11,16,17,19').split(',').map(Number));
const FULL = process.env.FULL !== '0';
fs.mkdirSync(OUT, { recursive: true });
const problems = [];
const results = [];

async function readQuestion(page) {
  return page.evaluate(() => {
    for (const el of document.querySelectorAll('div')) {
      const t = (el.textContent || '').replace(/\s+/g, '');
      const m = /^(\d+)([×+−-])(\d+)=(\?|\d*)$/.exec(t);
      if (m && el.children.length >= 5) return { a: +m[1], op: m[2], b: +m[3], draft: m[4], text: t };
    }
    return null;
  });
}
async function freshQuestion(page, prev, timeout = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const q = await readQuestion(page);
    const popup = await page.locator('div[class*="bg-black/60"]').isVisible().catch(() => false);
    if (popup) { await page.locator('div[class*="bg-black/60"]').click({ position: { x: 5, y: 5 }, timeout: 500 }).catch(() => {}); }
    if (q && q.draft === '?' && !popup && (prev === null || q.text !== prev || Date.now() - t0 > 4000)) return q;
    if (await page.getByRole('button', { name: /Play Again/ }).isVisible().catch(() => false)) return 'victory';
    await page.waitForTimeout(100);
  }
  return null;
}
const ans = q => q.op === '×' ? q.a * q.b : q.op === '+' ? q.a + q.b : q.a - q.b;
async function enter(page, size, digits) {
  if (size.hasTouch) {
    for (const d of digits) await page.locator('div.grid.grid-cols-3 button', { hasText: new RegExp(`^${d}$`) }).tap();
    await page.locator('div.grid.grid-cols-3 button', { hasText: /^GO$/ }).tap();
  } else {
    for (const d of digits) await page.keyboard.press(d);
    await page.keyboard.press('Enter');
  }
}
async function geometry(page) {
  return page.evaluate(() => {
    const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const f = window.__puppet;
    const pad = document.querySelector('div.grid.grid-cols-3');
    const q = document.querySelector('div[style*="width: 420px"]');
    const svg = document.querySelector('svg[aria-label$=" dragon in her cave"]');
    const st = f ? f.state() : null;
    return { W: innerWidth, H: innerHeight, dragon: f ? f.rect() : null, pad: r(pad), q: r(q), vb: svg && svg.getAttribute('viewBox'),
      st: st && { n: st.n, age: st.age, nv: +st.nv.toFixed(2), hatched: st.hatched, busy: st.busy, jobs: st.jobs, sprites: st.sprites },
      label: (document.querySelector('p.font-black.tracking-wide') || {}).textContent || '',
      nodes: svg ? svg.querySelectorAll('*').length : 0,
      overflowX: document.documentElement.scrollWidth > innerWidth + 1 };
  });
}
const overlap = (a, b) => a && b && Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));

(async () => {
  const browser = await engine.launch();
  for (const size of SIZES) {
    const ctx = await browser.newContext({ viewport: size.viewport, isMobile: size.isMobile, hasTouch: size.hasTouch, deviceScaleFactor: size.deviceScaleFactor });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/cdn.tailwindcss.com/.test(m.text())) errors.push(m.type() + ': ' + m.text()); });
    await page.goto(URL);
    await page.getByRole('button', { name: /Start Adventure/ }).click();
    await page.locator('h3').nth(+(process.env.EGG||0)).click();   // her egg
    await page.waitForFunction(() => window.__puppet && window.__puppet.state && window.__puppet.rect(), null, { timeout: 20000 }).catch(() => problems.push(`${size.tag}: puppet never loaded`));
    await page.waitForTimeout(1200);
    const tag = `${ENGINE}-${size.tag}`;
    let g = await geometry(page);
    await page.screenshot({ path: path.join(OUT, `${tag}-n00.png`) });
    const log = [];
    const check = (g, n, when) => {
      if (g.pad && g.pad.b > g.H + 1) problems.push(`${tag} ${when}: the number pad runs off the bottom (${g.pad.b.toFixed(0)} > ${g.H})`);
      if (g.overflowX) problems.push(`${tag} ${when}: page scrolls sideways`);
      if (g.dragon) {
        const d = g.dragon;
        if (d.l < -2 || d.r > g.W + 2 || d.t < -2) problems.push(`${tag} ${when}: dragon off screen ${JSON.stringify(d)}`);
        const o1 = overlap(d, g.pad), o2 = overlap(d, g.q);
        const area = (d.r - d.l) * (d.b - d.t);
        if (o1 > 0.02 * area) problems.push(`${tag} ${when}: dragon under the pad (${(100 * o1 / area).toFixed(0)}%)`);
        if (o2 > 0.06 * area) problems.push(`${tag} ${when}: dragon under the question (${(100 * o2 / area).toFixed(0)}%)`);
      }
    };
    check(g, 0, 'n0');
    log.push({ n: 0, ...g });
    if (!FULL) { results.push({ tag, log, errors }); await ctx.close(); continue; }
    let prev = null, n = 0;
    for (let guard = 0; guard < 40; guard++) {
      const q = await freshQuestion(page, prev);
      if (q === 'victory' || !q) {
        if (!q) {
          const dbg = await page.evaluate(() => ({ body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300), st: window.__puppet && window.__puppet.state() }));
          problems.push(`${size.tag}: no fresh question after answer ${n}: ${JSON.stringify(dbg).slice(0, 400)}`);
        }
        break;
      }
      await enter(page, size, String(ans(q)));
      n++;
      prev = q.text;
      // the number flies at ~1.2-1.5 s, then she eats and grows (a swirl takes ~4 s)
      const swirl = [6, 11, 17].includes(n);
      if (SHOTS.has(n)) {
        await page.waitForTimeout(1900);
        await page.screenshot({ path: path.join(OUT, `${tag}-n${String(n).padStart(2, '0')}-eat.png`) });
        await page.waitForTimeout(swirl ? 2900 : 1800);
        g = await geometry(page);
        await page.screenshot({ path: path.join(OUT, `${tag}-n${String(n).padStart(2, '0')}.png`) });
      } else {
        await page.waitForTimeout(swirl ? 4600 : 3000);
        g = await geometry(page);
      }
      check(g, n, `n${n}`);
      if (g.st && n < 20 && g.st.n !== n) problems.push(`${tag} n${n}: puppet says n=${g.st.n}`);
      log.push({ n, ...g });
      if (n >= 20) break;
    }
    // the victory screen: the grown-up eats the last number and roars
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, `${tag}-victory.png`) });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(OUT, `${tag}-victory2.png`) });
    const vic = await page.evaluate(() => {
      const s = document.querySelector('svg[aria-label$=", fully grown"]');
      return s ? { vb: s.getAttribute('viewBox'), nodes: s.querySelectorAll('*').length, box: s.getBoundingClientRect().toJSON() } : null;
    });
    if (!vic) problems.push(`${tag}: no Frost Wing on the victory screen`);
    results.push({ tag, n, log: log.map(l => ({ n: l.n, st: l.st, label: l.label, dragon: l.dragon && Object.fromEntries(Object.entries(l.dragon).map(([k, v]) => [k, Math.round(v)])), vb: l.vb, nodes: l.nodes })), vic, errors: errors.slice(0, 8) });
    if (errors.length) problems.push(`${tag}: ${errors.length} console errors/warnings: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, `${ENGINE}-results.json`), JSON.stringify({ results, problems }, null, 1));
  console.log(JSON.stringify(results.map(r => ({ tag: r.tag, n: r.n, last: r.log[r.log.length - 1], vic: r.vic, errors: r.errors })), null, 0).slice(0, 6000));
  console.log('PROBLEMS', problems.length, JSON.stringify(problems, null, 1));
})();
