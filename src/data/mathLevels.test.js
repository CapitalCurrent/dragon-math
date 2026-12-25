import { MATH_LEVELS, FACT_POOLS, COUNT_ITEMS } from './mathLevels';

const { buildTimes, buildTables, easyLight, isEasyTimes, factToQuestion } = FACT_POOLS;
const level = id => MATH_LEVELS.find(l => l.id === id);

test('level ids are unique and the times levels follow level 7', () => {
  const ids = MATH_LEVELS.map(l => l.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.slice(-6)).toEqual([7, 8, 9, 10, 11, 12]);
});

test('no fact is skipped: 0-9 has all 100 (0×0 too), 0-10 has all 121', () => {
  const nine = buildTimes(0, 9);
  expect(nine).toHaveLength(100);
  expect(new Set(nine.map(f => f.key)).size).toBe(100);
  expect(nine.some(f => f.a === 0 && f.b === 0)).toBe(true);
  expect(nine.some(f => f.a === 7 && f.b === 8) && nine.some(f => f.a === 8 && f.b === 7)).toBe(true);
  expect(buildTimes(0, 10)).toHaveLength(121);
  expect(Math.max(...buildTimes(0, 10).map(f => f.a * f.b))).toBe(100);
});

test('a table pool is that table against 0-10, both orders', () => {
  const t34 = buildTables([3, 4]);
  expect(t34).toHaveLength(40); // 121 pairs minus the 81 with neither factor 3 or 4
  for (let n = 0; n <= 10; n++) {
    for (const t of [3, 4]) {
      expect(t34.some(f => f.a === t && f.b === n)).toBe(true);
      expect(t34.some(f => f.a === n && f.b === t)).toBe(true);
    }
  }
  expect(t34.every(f => [3, 4].includes(f.a) || [3, 4].includes(f.b))).toBe(true);
  expect(buildTables([0, 1, 2, 5, 10])).toHaveLength(85);
  expect(buildTables([6, 7, 8, 9])).toHaveLength(72);
});

test('fewer 0s and 1s: over 3 decks every hard fact comes 3 times, every easy one exactly once', () => {
  const facts = buildTimes(0, 9);
  const easy = facts.filter(isEasyTimes);
  const hard = facts.filter(f => !isEasyTimes(f));
  expect(easy).toHaveLength(36);
  const next = easyLight(facts);
  const counts = {};
  for (let d = 0; d < 3; d++) {
    const deck = next();
    expect(deck.filter(isEasyTimes).length).toBe(12); // a third of the easy ones per deck
    for (const f of deck) counts[f.key] = (counts[f.key] || 0) + 1;
  }
  for (const f of hard) expect(counts[f.key]).toBe(3);
  for (const f of easy) expect(counts[f.key]).toBe(1);
});

test('a times question shows × and has the product as its answer', () => {
  expect(factToQuestion({ a: 7, b: 8, op: '×', key: 'x7x8' }))
    .toEqual({ a: 7, b: 8, op: '×', answer: 56, display: '7 × 8' });
  // the add / subtract levels are unchanged
  expect(factToQuestion({ a: 7, b: 8, op: '+' }).display).toBe('7 + 8');
  expect(factToQuestion({ a: 9, b: 4, op: '-' }).answer).toBe(5);
});

// [level id, the facts it covers, biggest answer]
test.each([
  [8, buildTables([0, 1, 2, 5, 10]), 100],
  [9, buildTables([3, 4]), 40],
  [10, buildTables([6, 7, 8, 9]), 90],
  [11, buildTimes(0, 9), 81],
  [12, buildTimes(0, 10), 100],
])('level %s: three decks deal every one of its facts, all ×, nothing else', (id, pool, maxAnswer) => {
  const gen = level(id).generate;
  const easyCount = pool.filter(isEasyTimes).length;
  const draws = 3 * (pool.length - easyCount) + easyCount; // exactly three decks
  const seen = new Set();
  let easySeen = 0;
  for (let i = 0; i < draws; i++) {
    const q = gen();
    expect(q.op).toBe('×');
    expect(q.answer).toBe(q.a * q.b);
    expect(q.answer).toBeLessThanOrEqual(maxAnswer);
    expect(String(q.answer).length).toBeLessThanOrEqual(3); // the pad takes up to 3 digits
    expect(q.display).toBe(`${q.a} × ${q.b}`);
    expect(pool.some(f => f.a === q.a && f.b === q.b)).toBe(true);
    if (Math.min(q.a, q.b) <= 1) easySeen++;
    seen.add(q.display);
  }
  expect(seen.size).toBe(pool.length); // no fact skipped
  expect(easySeen).toBe(easyCount); // the easy ones: once in three decks
});

test('the counting levels count dinos, dragons and eggs, never the same thing twice running', () => {
  const allowed = new Set(['🦕', '🦖', '🐉', '🐲', '🥚']);
  expect(COUNT_ITEMS.every(i => allowed.has(i.emoji) && i.name)).toBe(true);
  expect(new Set(COUNT_ITEMS.map(i => i.emoji)).size).toBe(COUNT_ITEMS.length);
  for (const id of ['0a', '0b', '0c']) {
    const lvl = level(id);
    expect(lvl.name.startsWith('🦕')).toBe(true);
    let last = null;
    for (let n = 0; n < 60; n++) {
      const q = lvl.generate();
      expect(q.type).toBe('counting');
      expect(allowed.has(q.item.emoji)).toBe(true);
      expect(q.item.emoji).not.toBe(last);
      last = q.item.emoji;
      expect(q.answer).toBe(q.count);
    }
  }
});
