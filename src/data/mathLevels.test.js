import { MATH_LEVELS, FACT_POOLS } from './mathLevels';

const { buildTimes, buildTimesHard, factToQuestion } = FACT_POOLS;
const level = id => MATH_LEVELS.find(l => l.id === id);

test('level ids are unique and the times levels follow level 7', () => {
  const ids = MATH_LEVELS.map(l => l.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.slice(-4)).toEqual([7, 8, 9, 10]);
});

test('times 0-9: every fact 0×1..9×9 once (0×0 skipped), answers 0-81', () => {
  const facts = buildTimes(0, 9);
  expect(facts).toHaveLength(99);
  expect(new Set(facts.map(f => f.key)).size).toBe(99);
  expect(facts.some(f => f.a === 0 && f.b === 0)).toBe(false);
  expect(facts.some(f => f.a === 7 && f.b === 8)).toBe(true);
  expect(facts.some(f => f.a === 8 && f.b === 7)).toBe(true);
  expect(Math.max(...facts.map(f => f.a * f.b))).toBe(81);
});

test('tricky times 6-9: both factors 2-9, at least one 6-9', () => {
  const facts = buildTimesHard();
  expect(facts).toHaveLength(48); // 8×8 pairs minus the 16 with both factors 2-5
  for (const f of facts) {
    expect(Math.min(f.a, f.b)).toBeGreaterThanOrEqual(2);
    expect(Math.max(f.a, f.b)).toBeGreaterThanOrEqual(6);
    expect(Math.max(f.a, f.b)).toBeLessThanOrEqual(9);
  }
});

test('times to 10: up to 10×10 = 100 (a 3-digit answer)', () => {
  const facts = buildTimes(0, 10);
  expect(facts).toHaveLength(120);
  expect(Math.max(...facts.map(f => f.a * f.b))).toBe(100);
});

test('a times question shows × and has the product as its answer', () => {
  expect(factToQuestion({ a: 7, b: 8, op: '×', key: 'x7x8' }))
    .toEqual({ a: 7, b: 8, op: '×', answer: 56, display: '7 × 8' });
  // the add / subtract levels are unchanged
  expect(factToQuestion({ a: 7, b: 8, op: '+' }).display).toBe('7 + 8');
  expect(factToQuestion({ a: 9, b: 4, op: '-' }).answer).toBe(5);
});

test.each([
  [8, 99, 81],
  [9, 48, 81],
  [10, 120, 100],
])('level %s deals every fact once per deck, all ×, answers ≤ %s', (id, deckSize, maxAnswer) => {
  const gen = level(id).generate;
  const seen = new Set();
  for (let i = 0; i < deckSize; i++) {
    const q = gen();
    expect(q.op).toBe('×');
    expect(q.answer).toBe(q.a * q.b);
    expect(q.answer).toBeLessThanOrEqual(maxAnswer);
    expect(String(q.answer).length).toBeLessThanOrEqual(3); // the pad takes up to 3 digits
    expect(q.display).toBe(`${q.a} × ${q.b}`);
    seen.add(q.display);
  }
  expect(seen.size).toBe(deckSize); // no repeats inside one pass of the deck
});
