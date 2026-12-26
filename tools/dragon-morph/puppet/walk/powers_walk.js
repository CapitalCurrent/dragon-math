// Plays a round USING each power once, when charged (icons per dragon in SIZES.order). EGG=<n> node powers_walk.js <url> <outDir>
const { chromium: webkit } = require('playwright');
const fs = require('fs'); const path = require('path');
const [, , URL = 'http://127.0.0.1:3010/', OUT = 'pwwalk'] = process.argv;
fs.mkdirSync(OUT, { recursive: true });
const SIZES = [
  { tag: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, order: ['💥','✨','💨','🔥','🛡️'] },
  { tag: 'desk', viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1, order: ['✨','💨','🔥','🛡️','💥'] },
];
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
const score = page => page.evaluate(() => { const m = /(\d+)\s*\/\s*(\d+)/.exec(document.body.innerText); return m ? +m[1] : null; });
const charged = page => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => !b.disabled && /TAP!/.test(b.textContent)).map(b => b.textContent.replace('TAP!', '').trim()));
const overlay = page => page.evaluate(() => ({
  bigIcon: [...document.querySelectorAll('div')].filter(d => d.style.fontSize === '110px').length,
  name: [...document.querySelectorAll('div')].filter(d => /^[A-Z][A-Za-z ]+!$/.test(d.textContent || '') && d.style.fontWeight === '900').map(d => d.textContent)[0] || null,
  st: window.__puppet ? (({ n, age, busy, jobs, hatched }) => ({ n, age, busy, jobs, hatched }))(window.__puppet.state()) : null,
  snow: (document.querySelector('image[href*="snow.webp"]') || { getAttribute: () => null }).getAttribute('opacity'),
}));

const ONLY = process.env.ONLY || '';
(async () => {
  const browser = await webkit.launch();
  const report = [];
  for (const size of SIZES.filter(z => !ONLY || ONLY.split(",").includes(z.tag))) {
    const ctx = await browser.newContext({ viewport: size.viewport, isMobile: size.isMobile, hasTouch: size.hasTouch, deviceScaleFactor: size.deviceScaleFactor });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e) + ' @score ' + lastScore));
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/cdn.tailwindcss.com/.test(m.text())) errors.push(m.type() + ': ' + m.text()); });
    await page.goto(URL);
    await page.getByRole('button', { name: /Start Adventure/ }).click();
    await page.locator('h3').nth(+(process.env.EGG||0)).click();
    await page.waitForFunction(() => window.__puppet && window.__puppet.rect(), null, { timeout: 20000 });
    await page.waitForTimeout(1200);
    const used = [], log = [];
    let lastScore = null;
    let prev = null, firstZero = null, tLast = 0, endWait = null, finalShot = null;
    for (let guard = 0; guard < 40; guard++) {
      const q = await freshQuestion(page, prev);
      if (q === 'victory' || !q) { if (!q) { errors.push('no fresh question after score ' + lastScore + ': ' + (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 300)))); await page.screenshot({ path: path.join(OUT, size.tag + '-stuck.png') }); const gs = await page.evaluate(() => { const c = document.getElementById('root'); const k = Object.keys(c).find(x => x.startsWith('__reactContainer')); let f = c[k]; const seen = []; const walk = fb => { for (let n = fb; n; n = n.sibling) { let h = n.memoizedState; while (h && typeof h === 'object' && 'next' in h) { const v = h.memoizedState; if (v && typeof v === 'object' && 'progressScore' in v && 'screen' in v) seen.push(v); h = h.next; } if (seen.length) return; if (n.child) walk(n.child); if (seen.length) return; } }; walk(f); const v = seen[0]; return v && { screen: v.screen, score: v.progressScore, showMerge: v.showMerge, eating: v.eating, roundDone: v.roundDone, activePower: v.activePower && v.activePower.id, activeSkill: v.activeSkill && v.activeSkill.name, newSkill: v.newSkill && v.newSkill.name, q: v.currentQuestion && v.currentQuestion.display, wrong: v.wrongAnswer }; }); errors.push('state: ' + JSON.stringify(gs)); } else endWait = Date.now() - tLast; break; }
      const sc = await score(page); lastScore = sc;
      const ch = await charged(page);
      if (ch.includes('💥') && firstZero === null) firstZero = sc;
      const pick = size.order.find(ic => ch.includes(ic) && !used.includes(ic));
      if (pick) {
        const btn = page.locator('button:not([disabled])', { hasText: pick }).first();
        if (size.hasTouch) await btn.tap(); else await btn.click();
        used.push(pick);
        await page.waitForTimeout(900);
        const mid = await overlay(page);
        await page.screenshot({ path: path.join(OUT, `${size.tag}-${used.length}-${pick.codePointAt(0).toString(16)}-a.png`) });
        await page.waitForTimeout(pick === '💥' ? 2900 : 2000);
        const after = await overlay(page);
        await page.screenshot({ path: path.join(OUT, `${size.tag}-${used.length}-${pick.codePointAt(0).toString(16)}-b.png`) });
        log.push({ at: sc, power: pick, mid, after });
      }
      await enter(page, size, String(ans(q)));
      tLast = Date.now();
      prev = q.text;
      await page.waitForTimeout(400);
      if ((await score(page)) >= 20) {
        await page.waitForTimeout(1900);
        finalShot = await overlay(page);
        finalShot.playAgain = await page.getByRole('button', { name: /Play Again/ }).isVisible().catch(() => false);
        await page.screenshot({ path: path.join(OUT, size.tag + '-final.png') });
      }
    }
    await page.waitForTimeout(1500);
    const victory = await page.getByRole('button', { name: /Play Again/ }).isVisible().catch(() => false);
    await page.screenshot({ path: path.join(OUT, `${size.tag}-end.png`) });
    report.push({ tag: size.tag, used, firstZeroAtScore: firstZero, victory, endWait, finalShot, errors, log: log.map(l => ({ at: l.at, power: l.power, bigIcon: l.mid.bigIcon, name: l.mid.name, snowAfter: l.after.snow })) });
    await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(report, null, 1));
})();
