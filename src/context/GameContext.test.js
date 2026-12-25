import { gameReducer, gameInitialState } from './GameContext';
import { DRAGON_LIST, ULTIMATE_LEAD, isUltimate } from '../data/dragons';
import { MATH_LEVELS, QUESTIONS_PER_ROUND } from '../data/mathLevels';

// A whole round with plain right answers, no skill used: who opens on which answer, with what charge.
function playRound(dragonId, level) {
  let s = gameReducer({ ...gameInitialState, level }, { type: 'SET_LEVEL', level });
  s = gameReducer(s, { type: 'SELECT_DRAGON', dragonId });
  s = { ...s, level };
  const opened = {};   // skill name -> { score, charge }
  const states = [];
  while (!s.roundDone) {
    s = gameReducer(s, { type: 'NEW_QUESTION' });
    const before = s.unlockedSkills;
    s = gameReducer(s, { type: 'CORRECT_ANSWER' });
    for (const n of s.unlockedSkills) if (!before.includes(n)) opened[n] = { score: s.progressScore, charge: s.skillCharges[n] };
    states.push(s);
    if (states.length > 100) throw new Error('the round never ended');
  }
  return { opened, states };
}

const sizes = [
  ['a 20-answer round', MATH_LEVELS.find(l => !l.questionsPerRound).id, QUESTIONS_PER_ROUND],
  ['a 10-answer round', MATH_LEVELS.find(l => l.questionsPerRound === 10).id, 10],
];

describe.each(sizes)('%s', (_, level, size) => {
  test.each(DRAGON_LIST.map(d => [d.id]))('%s: the ultimate opens before the end, fully charged; the others open where they always did', id => {
    const dragon = DRAGON_LIST.find(d => d.id === id);
    const { opened, states } = playRound(id, level);
    for (const skill of dragon.skills) {
      const o = opened[skill.name];
      expect(o).toBeDefined();
      if (isUltimate(skill)) {
        expect(o.score).toBe(size - ULTIMATE_LEAD);
        expect(o.charge).toBe(3);
      } else {
        expect(o.score).toBe(Math.round(skill.unlocksAt * size));
      }
    }
    // the answer it opens on is not the last: the round is still going
    const at = states.find(s => s.progressScore === size - ULTIMATE_LEAD);
    expect(at.screen).toBe('playing');
  });
});

test('using the ultimate the moment it opens: one more right answer ends the round (the boost counts 2)', () => {
  const level = sizes[0][1];
  for (const dragon of DRAGON_LIST) {
    let s = gameReducer({ ...gameInitialState, level }, { type: 'SELECT_DRAGON', dragonId: dragon.id });
    s = { ...s, level };
    const ult = dragon.skills.find(isUltimate);
    while (!s.unlockedSkills.includes(ult.name)) {
      s = gameReducer(gameReducer(s, { type: 'NEW_QUESTION' }), { type: 'CORRECT_ANSWER' });
    }
    expect(s.screen).toBe('playing');
    expect(s.newSkill && s.newSkill.name).toBe(ult.name);
    s = gameReducer(s, { type: 'NEW_QUESTION' });
    s = gameReducer(s, { type: 'USE_SKILL', skill: ult });
    expect(s.activeSkill.name).toBe(ult.name);
    expect(s.skillCharges[ult.name]).toBe(0);
    s = gameReducer(s, { type: 'CORRECT_ANSWER' });
    expect(s.progressScore).toBe(QUESTIONS_PER_ROUND);
    // the round is over, but the win screen waits for the power to play out: no next question, no new power
    expect(s.roundDone).toBe(true);
    expect(s.screen).toBe('playing');
    const q = s.currentQuestion;
    expect(gameReducer(s, { type: 'NEW_QUESTION' }).currentQuestion).toBe(q);
    expect(gameReducer(s, { type: 'USE_SKILL', skill: dragon.skills[0] }).activeSkill).toBe(s.activeSkill);
    s = gameReducer(s, { type: 'FINISH_ROUND' });
    expect(s.screen).toBe('victory');
    expect(s.roundDone).toBe(false);
    expect(s.activeSkill).toBe(null);
  }
});

test('FINISH_ROUND does nothing while the round is still going', () => {
  const s = gameReducer({ ...gameInitialState }, { type: 'SELECT_DRAGON', dragonId: 'frost' });
  expect(gameReducer(s, { type: 'FINISH_ROUND' })).toBe(s);
});

test('the dev slider opens the ultimate at the same point', () => {
  const level = sizes[0][1];
  const frost = DRAGON_LIST.find(d => d.id === 'frost');
  let s = gameReducer({ ...gameInitialState, level }, { type: 'SELECT_DRAGON', dragonId: 'frost' });
  s = { ...s, level };
  const ult = frost.skills.find(isUltimate).name;
  expect(gameReducer(s, { type: 'DEV_SET_PROGRESS', progress: 17 / 20 }).unlockedSkills).not.toContain(ult);
  expect(gameReducer(s, { type: 'DEV_SET_PROGRESS', progress: 18 / 20 }).unlockedSkills).toContain(ult);
});
