// Math levels matching SC College and Career Ready Standards progression
// Counting levels (0A-0C) for pre-readers learning number identification
// Math levels (1-7) for addition/subtraction facts
// Times-table levels (8-12) for multiplication facts (shown with ×)

// Vehicle types for counting levels — rotates randomly each question
const VEHICLES = [
  { emoji: '🚜', name: 'tractors' },
  { emoji: '🚒', name: 'fire trucks' },
  { emoji: '🚛', name: 'dump trucks' },
  { emoji: '🏗️', name: 'cranes' },
  { emoji: '🚙', name: 'trucks' },
  { emoji: '🚂', name: 'trains' },
  { emoji: '🚁', name: 'helicopters' },
  { emoji: '🏎️', name: 'race cars' },
  { emoji: '🚀', name: 'rockets' },
  { emoji: '🚜', name: 'bulldozers' },
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Deck-based generator: shuffles a fact pool and deals without replacement.
// When the deck runs out, reshuffle. Guarantees no near-duplicates inside a cycle.
// `facts` is a list, or a function that returns the next deck's list (see easyLight).
function deckGenerator(facts, toQuestion) {
  let deck = [];
  let lastDealt = null;
  return () => {
    if (deck.length === 0) {
      deck = shuffle(typeof facts === 'function' ? facts() : facts);
      // Avoid the very first card of a new deck matching the last card of the old one
      if (lastDealt && deck.length > 1 && deck[deck.length - 1].key === lastDealt.key) {
        [deck[deck.length - 1], deck[0]] = [deck[0], deck[deck.length - 1]];
      }
    }
    const fact = deck.pop();
    lastDealt = fact;
    return toQuestion(fact);
  };
}

// === FACT POOLS ===
// Each builder returns a list of unique problems with a stable `key` for the deck.

// Addition 0-9: all (a,b) with a,b ∈ [0,9]; skip 0+0.
function buildAdd09() {
  const facts = [];
  for (let a = 0; a <= 9; a++) {
    for (let b = 0; b <= 9; b++) {
      if (a === 0 && b === 0) continue;
      facts.push({ a, b, op: '+', key: `+${a}+${b}` });
    }
  }
  return facts;
}

// Doubles (1+1..9+9) + near-doubles (a + a±1) in both directions.
function buildDoublesNear() {
  const facts = [];
  for (let a = 1; a <= 9; a++) {
    facts.push({ a, b: a, op: '+', key: `+${a}+${a}` });
  }
  for (let a = 0; a <= 8; a++) {
    facts.push({ a, b: a + 1, op: '+', key: `+${a}+${a + 1}` });
    facts.push({ a: a + 1, b: a, op: '+', key: `+${a + 1}+${a}` });
  }
  return facts;
}

// Making 10: the 11 pairs that sum to 10 (0+10..10+0).
function buildMakingTen() {
  const facts = [];
  for (let a = 0; a <= 10; a++) {
    facts.push({ a, b: 10 - a, op: '+', key: `+${a}+${10 - a}` });
  }
  return facts;
}

// Addition to 20: all (a,b) with a,b ∈ [0,10] and sum ≤ 20; skip 0+0.
function buildAddTo20() {
  const facts = [];
  for (let a = 0; a <= 10; a++) {
    for (let b = 0; b <= 10; b++) {
      if (a === 0 && b === 0) continue;
      if (a + b > 20) continue;
      facts.push({ a, b, op: '+', key: `+${a}+${b}` });
    }
  }
  return facts;
}

// Subtraction within 0-9: difference 0-9, subtrahend 1-9, minuend ≤ 18.
// Skips a-0 (trivial); keeps a-a (= 0).
function buildSub09() {
  const facts = [];
  for (let answer = 0; answer <= 9; answer++) {
    for (let b = 1; b <= 9; b++) {
      const a = answer + b;
      facts.push({ a, b, op: '-', key: `-${a}-${b}` });
    }
  }
  return facts;
}

// Subtraction to 18: all (a,b) with minuend ≤ 18 and difference 0-9.
// Skips a-0 (trivial); keeps a-a (= 0) since that's a real fact-family entry.
function buildSubTo18() {
  const facts = [];
  for (let a = 1; a <= 18; a++) {
    for (let b = 1; b <= Math.min(a, 9); b++) {
      const ans = a - b;
      if (ans <= 9) facts.push({ a, b, op: '-', key: `-${a}-${b}` });
    }
  }
  return facts;
}

// Times tables: every (a,b) with a,b in [lo,hi], 0×0 included (Ryan 12/19: she does them ALL).
// Both orders are separate facts (3×7 and 7×3), as on a times-table chart.
function buildTimes(lo, hi) {
  const facts = [];
  for (let a = lo; a <= hi; a++) {
    for (let b = lo; b <= hi; b++) {
      facts.push({ a, b, op: '×', key: `x${a}x${b}` });
    }
  }
  return facts;
}

// The listed tables against 0-10, both orders: [3, 4] = 3×0..3×10, 0×3..10×3, and the same for 4.
function buildTables(tables) {
  return buildTimes(0, 10).filter(f => tables.includes(f.a) || tables.includes(f.b));
}

// Ryan 12/19: never skip a fact, just ask fewer of the easy ×0 and ×1 ones. Each deck holds every
// other fact once plus the next third of the easy ones (re-split every 3 decks), so the easy ones
// come up a third as often and every one of them still comes up once in every 3 decks.
const isEasyTimes = f => Math.min(f.a, f.b) <= 1;
const EASY_PARTS = 3;
function easyLight(facts) {
  const easy = facts.filter(isEasyTimes);
  const rest = facts.filter(f => !isEasyTimes(f));
  let parts = [];
  let turn = 0;
  return () => {
    if (turn % EASY_PARTS === 0) {
      const mixed = shuffle(easy);
      parts = Array.from({ length: EASY_PARTS }, (_, i) => mixed.filter((_, j) => j % EASY_PARTS === i));
    }
    return [...rest, ...parts[turn++ % EASY_PARTS]];
  };
}

// Convert a fact (with op) into a question object the game expects.
function factToQuestion(f) {
  if (f.op === '×') {
    return { a: f.a, b: f.b, op: '×', answer: f.a * f.b, display: `${f.a} × ${f.b}` };
  }
  if (f.op === '-') {
    return { a: f.a, b: f.b, op: '-', answer: f.a - f.b, display: `${f.a} − ${f.b}` };
  }
  return { a: f.a, b: f.b, op: '+', answer: f.a + f.b, display: `${f.a} + ${f.b}` };
}

function countingGenerator(min, max) {
  // Track last vehicle to avoid repeats
  let lastVehicleIdx = -1;
  return () => {
    const count = min + Math.floor(Math.random() * (max - min + 1));
    let vIdx;
    do {
      vIdx = Math.floor(Math.random() * VEHICLES.length);
    } while (vIdx === lastVehicleIdx && VEHICLES.length > 1);
    lastVehicleIdx = vIdx;
    const vehicle = VEHICLES[vIdx];
    return {
      type: 'counting',
      answer: count,
      count,
      vehicle,
      display: `${count}`,
    };
  };
}

export const MATH_LEVELS = [
  // === COUNTING LEVELS (for pre-readers) ===
  {
    id: '0a',
    name: '🚛 1-5',
    description: 'Count 1 to 5',
    questionsPerRound: 10,
    passThreshold: 0.8,
    generate: countingGenerator(1, 5),
  },
  {
    id: '0b',
    name: '🚛 6-10',
    description: 'Count 6 to 10',
    questionsPerRound: 10,
    passThreshold: 0.8,
    generate: countingGenerator(6, 10),
  },
  {
    id: '0c',
    name: '🚛 1-10',
    description: 'Count 1 to 10',
    questionsPerRound: 10,
    passThreshold: 0.8,
    generate: countingGenerator(1, 10),
  },
  // === MATH LEVELS ===
  {
    id: 1,
    name: 'Addition 0-9',
    description: 'Add numbers from 0 to 9',
    passThreshold: 0.95,
    generate: deckGenerator(buildAdd09(), factToQuestion),
  },
  {
    id: 2,
    name: 'Doubles & Near Doubles',
    description: 'Special addition patterns',
    passThreshold: 0.95,
    generate: deckGenerator(buildDoublesNear(), factToQuestion),
  },
  {
    id: 3,
    // 70% making-10 from a dedicated deck, 30% distractor adds from a separate deck.
    // Both decks deal without replacement, so neither side near-duplicates inside a cycle.
    name: 'Making 10',
    description: 'Pairs that add up to 10',
    passThreshold: 0.95,
    generate: (() => {
      const tenDeck = deckGenerator(buildMakingTen(), factToQuestion);
      const distractorDeck = deckGenerator(buildAdd09(), factToQuestion);
      return () => (Math.random() < 0.3 ? distractorDeck() : tenDeck());
    })(),
  },
  {
    id: 4,
    name: 'Addition to 20',
    description: 'Add numbers with sums up to 20',
    passThreshold: 0.95,
    generate: deckGenerator(buildAddTo20(), factToQuestion),
  },
  {
    id: 5,
    name: 'Subtraction 0-9',
    description: 'Subtract numbers from 0 to 9',
    passThreshold: 0.95,
    generate: deckGenerator(buildSub09(), factToQuestion),
  },
  {
    id: 6,
    name: 'Subtraction to 18',
    description: 'Subtract with sums up to 18',
    passThreshold: 0.95,
    generate: deckGenerator(buildSubTo18(), factToQuestion),
  },
  {
    id: 7,
    name: 'Mixed Add & Subtract',
    description: 'Addition and subtraction to 18!',
    passThreshold: 0.95,
    generate: deckGenerator(
      [...buildAddTo20(), ...buildSubTo18()],
      factToQuestion,
    ),
  },
  // === TIMES TABLES === (every fact; ×0 and ×1 asked a third as often - see easyLight)
  {
    id: 8,
    name: '×0 ×1 ×2 ×5 ×10',
    description: 'The 0, 1, 2, 5 and 10 times tables',
    passThreshold: 0.95,
    generate: deckGenerator(easyLight(buildTables([0, 1, 2, 5, 10])), factToQuestion),
  },
  {
    id: 9,
    name: '×3 ×4',
    description: 'The 3 and 4 times tables',
    passThreshold: 0.95,
    generate: deckGenerator(easyLight(buildTables([3, 4])), factToQuestion),
  },
  {
    id: 10,
    name: '×6 ×7 ×8 ×9',
    description: 'The 6, 7, 8 and 9 times tables',
    passThreshold: 0.95,
    generate: deckGenerator(easyLight(buildTables([6, 7, 8, 9])), factToQuestion),
  },
  {
    id: 11,
    name: 'All Times 0-9',
    description: 'Every times fact from 0×0 to 9×9',
    passThreshold: 0.95,
    generate: deckGenerator(easyLight(buildTimes(0, 9)), factToQuestion),
  },
  {
    id: 12,
    name: 'All Times to 10',
    description: 'Every times fact up to 10×10 = 100',
    passThreshold: 0.95,
    generate: deckGenerator(easyLight(buildTimes(0, 10)), factToQuestion),
  },
];

// Fact pools, exported for tests.
export const FACT_POOLS = { buildTimes, buildTables, easyLight, isEasyTimes, factToQuestion };

export const QUESTIONS_PER_ROUND = 20;
