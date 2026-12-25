// 황주연 카드 풀과 레오르몬 계열 필살기 (02 16.1)
import type { CardDef, Effect } from '../core/types';

const dmg = (amount: number, hits?: number): Effect =>
  hits === undefined
    ? { op: 'damage', amount, target: 'enemy' }
    : { op: 'damage', amount, hits, target: 'enemy' };
const shield = (amount: number): Effect => ({ op: 'shield', amount });
const strength = (amount: number): Effect => ({
  op: 'applyStatus',
  status: 'strength',
  amount,
  target: 'self',
});

export const jeriCards = [
  // ── 기본 ──
  {
    id: 'lion_fist',
    name: '사자 주먹',
    type: 'attack',
    rarity: 'basic',
    pool: 'jeri',
    base: { cost: 1, effects: [dmg(3, 2)] },
    upgraded: { cost: 1, effects: [dmg(4, 2)] },
  },

  // ── 일반 ──
  {
    id: 'discipline',
    name: '단련',
    type: 'skill',
    rarity: 'common',
    pool: 'jeri',
    base: { cost: 1, effects: [strength(1), shield(4)] },
    upgraded: { cost: 1, effects: [strength(1), shield(7)] },
  },
  {
    id: 'twin_fist',
    name: '연속 정권',
    type: 'attack',
    rarity: 'common',
    pool: 'jeri',
    base: { cost: 1, effects: [dmg(2, 3)] },
    upgraded: { cost: 1, effects: [dmg(3, 3)] },
  },
  {
    id: 'steady_stance',
    name: '버티는 자세',
    type: 'skill',
    rarity: 'common',
    pool: 'jeri',
    base: {
      cost: 1,
      effects: [{ op: 'shield', amount: 7, amountPer: { source: 'strength', times: 1 } }],
    },
    upgraded: {
      cost: 1,
      effects: [{ op: 'shield', amount: 10, amountPer: { source: 'strength', times: 1 } }],
    },
  },
  {
    id: 'lion_roar',
    name: '사자후',
    type: 'skill',
    rarity: 'common',
    pool: 'jeri',
    base: {
      cost: 1,
      effects: [
        { op: 'applyStatus', status: 'weak', amount: 1, target: 'allEnemies' },
        strength(1),
      ],
    },
    upgraded: {
      cost: 1,
      effects: [
        { op: 'applyStatus', status: 'weak', amount: 2, target: 'allEnemies' },
        strength(1),
      ],
    },
  },
  {
    id: 'heavy_palm',
    name: '일격 장타',
    type: 'attack',
    rarity: 'common',
    pool: 'jeri',
    base: {
      cost: 2,
      effects: [
        { op: 'damage', amount: 11, target: 'enemy', amountPer: { source: 'strength', times: 2 } },
      ],
    },
    upgraded: {
      cost: 2,
      effects: [
        { op: 'damage', amount: 14, target: 'enemy', amountPer: { source: 'strength', times: 2 } },
      ],
    },
  },
  {
    id: 'hand_puppet',
    name: '손 인형',
    type: 'skill',
    rarity: 'common',
    pool: 'jeri',
    base: { cost: 0, effects: [{ op: 'draw', count: 1 }, shield(2)] },
    upgraded: { cost: 0, effects: [{ op: 'draw', count: 1 }, shield(4)] },
  },

  // ── 고급 ──
  {
    id: 'beast_combo',
    name: '수왕 연권',
    type: 'attack',
    rarity: 'uncommon',
    pool: 'jeri',
    base: { cost: 2, effects: [dmg(3, 4)] },
    upgraded: { cost: 2, effects: [dmg(4, 4)] },
  },
  {
    id: 'meditation',
    name: '명상',
    type: 'skill',
    rarity: 'uncommon',
    pool: 'jeri',
    base: { cost: 1, effects: [strength(2)], keywords: ['exhaust'] },
    upgraded: { cost: 1, effects: [strength(3)], keywords: ['exhaust'] },
  },
  {
    id: 'guardian_strike',
    name: '수호의 일격',
    type: 'attack',
    rarity: 'uncommon',
    pool: 'jeri',
    base: { cost: 1, effects: [dmg(6), shield(6)] },
    upgraded: { cost: 1, effects: [dmg(8), shield(8)] },
  },
  {
    id: 'brave_heart',
    name: '용기의 마음',
    type: 'skill',
    rarity: 'uncommon',
    pool: 'jeri',
    base: {
      cost: 1,
      effects: [shield(7), { op: 'ifStage', min: 'champion', then: [strength(1)] }],
    },
    upgraded: {
      cost: 1,
      effects: [shield(10), { op: 'ifStage', min: 'champion', then: [strength(1)] }],
    },
  },

  // ── 희귀 ──
  {
    id: 'hundred_fists',
    name: '백렬권',
    type: 'attack',
    rarity: 'rare',
    pool: 'jeri',
    base: {
      cost: 2,
      effects: [
        {
          op: 'damage',
          amount: 2,
          target: 'enemy',
          hits: 4,
          hitsPer: { source: 'strength', every: 1, max: 5 },
        },
      ],
    },
    upgraded: {
      cost: 2,
      effects: [
        {
          op: 'damage',
          amount: 2,
          target: 'enemy',
          hits: 6,
          hitsPer: { source: 'strength', every: 1, max: 5 },
        },
      ],
    },
  },
  {
    id: 'lion_spirit',
    name: '사자의 혼',
    type: 'skill',
    rarity: 'rare',
    pool: 'jeri',
    base: {
      cost: 1,
      effects: [strength(3), { op: 'loseHp', amount: 3 }],
      keywords: ['exhaust'],
    },
    upgraded: {
      cost: 1,
      effects: [strength(4), { op: 'loseHp', amount: 3 }],
      keywords: ['exhaust'],
    },
  },
  {
    id: 'jeri_wish',
    name: '주연의 바람',
    type: 'skill',
    rarity: 'rare',
    pool: 'jeri',
    base: {
      cost: 1,
      effects: [{ op: 'ifStage', min: 'mega', then: [strength(3), shield(12)], else: [shield(8)] }],
    },
    upgraded: {
      cost: 1,
      effects: [
        { op: 'ifStage', min: 'mega', then: [strength(4), shield(15)], else: [shield(11)] },
      ],
    },
  },

  // ── 필살기 (특수, 보상·상점에 안 나옴) ──
  {
    id: 'beast_king_fist',
    name: '수왕권',
    type: 'signature',
    rarity: 'special',
    pool: 'none',
    base: { cost: 2, effects: [dmg(11), strength(1)], keywords: ['retain'] },
    upgraded: { cost: 2, effects: [dmg(11), strength(1)], keywords: ['retain'] },
  },
  {
    id: 'frost_fist',
    name: '빙결권',
    type: 'signature',
    rarity: 'special',
    pool: 'none',
    base: {
      cost: 2,
      effects: [
        { op: 'damage', amount: 8, target: 'enemy', hits: 2 },
        { op: 'shield', amount: 3, amountPer: { source: 'strength', times: 1 } },
      ],
      keywords: ['retain'],
    },
    upgraded: {
      cost: 2,
      effects: [
        { op: 'damage', amount: 8, target: 'enemy', hits: 2 },
        { op: 'shield', amount: 3, amountPer: { source: 'strength', times: 1 } },
      ],
      keywords: ['retain'],
    },
  },
  {
    id: 'howling_crusher',
    name: '하울링 크러셔',
    type: 'signature',
    rarity: 'special',
    pool: 'none',
    base: {
      cost: 3,
      effects: [
        {
          op: 'damage',
          amount: 6,
          target: 'enemy',
          hits: 4,
          hitsPer: { source: 'strength', every: 2, max: 4 },
        },
      ],
      keywords: ['retain'],
    },
    upgraded: {
      cost: 3,
      effects: [
        {
          op: 'damage',
          amount: 6,
          target: 'enemy',
          hits: 4,
          hitsPer: { source: 'strength', every: 2, max: 4 },
        },
      ],
      keywords: ['retain'],
    },
  },
] satisfies CardDef[];
