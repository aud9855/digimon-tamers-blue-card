// 규칙 상수 (03 6절). 밸런스 조정은 이 파일과 다른 data 파일만 고칩니다.
import type { FormTraitId, NodeType, Rarity, Stage } from '../core/types';

export type RarityWeights = Partial<Record<Rarity, number>>;
export type EncounterTierForMap = 'easy' | 'normal';

export interface MapRowRule {
  /** 칸 종류 가중치 (02 6절 3번) */
  weights: Partial<Record<NodeType, number>>;
  /** 앞 칸부터 차례로 정해 둔 종류. 이 칸들 뒤의 칸은 weights로 정합니다 (4행) */
  fixed?: NodeType[];
  /** 전투 칸의 조우 난이도 */
  encounterTier?: EncounterTierForMap;
  /** 2막부터 쓰는 조우 난이도 (없으면 encounterTier, 02 17.3) */
  laterActTier?: EncounterTierForMap;
}

export const constants = {
  // ── 단계 (02 1절) ──
  STAGE_ORDER: ['rookie', 'champion', 'ultimate', 'mega'] as Stage[],

  // ── 전투 (02 3절) ──
  HAND_SIZE: 5,
  HAND_LIMIT: 10,
  MAX_OVERDRAW: 3,
  ACCEL_PER_POINT: 0.35,
  ATTR_STRONG: 1.5,
  ATTR_WEAK: 0.75,
  WEAK_MULT: 0.75,
  VULNERABLE_MULT: 1.5,
  EVOLVE_BASE_COST: { champion: 4, ultimate: 4, mega: 5 } as Partial<Record<Stage, number>>,
  /** 전투 턴이 하나 지날 때마다 진화 비용에서 뺌, 할인으로는 1 아래로 안 감 (02 3.7) */
  EVOLVE_WAIT_DISCOUNT: 1,
  /** 건너뛴 단계마다 진화 비용에 더함 (02 13.3) */
  SKIP_EVOLVE_COST: 0,
  /** 단계를 건너뛰는 진화는 기다린 턴마다 이만큼 더 싸짐 (02 13.3) */
  SKIP_EVOLVE_WAIT_BONUS: 1,

  // ── 동료·형태 특성 (02 12.5, 12.6) ──
  COMPANION_SLOTS: 2,
  FORM_TRAITS: ['tough', 'sharp'] as FormTraitId[],
  FORM_TRAIT_TEMP_HP: 6,
  FORM_TRAIT_POWER: 1,

  // ── 매트릭스 에볼루션 (02 13.1) ──
  MATRIX_HAND_BONUS: 2,
  MATRIX_MEMORY_BONUS: 1,

  // ── 폭주 진화 (02 13.2) ──
  /** 시작 칩 후보 수 (02 12.7, 13.5) */
  START_CHIP_CHOICES: 3,
  /** 판 시작에 보여 주는 변이 수 (02 15.1) */
  MUTATION_CHOICES: 3,
  /** 변이로 줄어도 전투 보상 카드 고르기는 이 장수 이상 (02 15.1) */
  MUTATION_MIN_REWARD_CARDS: 1,
  RAMPAGE_HP_PCT: 0.25,
  RAMPAGE_HP_LOSS: 4,
  RAMPAGE_CURSE_ID: 'rampage_scar',

  // ── 막 (02 2절, 7.6) ──
  ACT_COUNT: 3,
  ACT_CLEAR_HEAL_PCT: 0.5,
  ACT_CLEAR_MAX_MEMORY_GAIN: 1,
  /** 막 보스 뒤 보스 칩 후보 수 (02 17.2) */
  BOSS_CHIP_OFFER_SIZE: 3,

  // ── 보상 (02 7.1) ──
  CARD_OFFER_SIZE: 3,
  REWARD_WEIGHTS_NORMAL: { common: 60, uncommon: 33, rare: 7 } as RarityWeights,
  REWARD_WEIGHTS_ELITE: { common: 45, uncommon: 45, rare: 10 } as RarityWeights,
  REWARD_WEIGHTS_BOSS: { rare: 100 } as RarityWeights,
  /** 전투 보상 카드가 강화되어 나올 확률 (퍼센트, 막별, 02 12.2) */
  UPGRADE_CHANCE: { 1: 0, 2: 15, 3: 30 } as Record<number, number>,
  BITS_NORMAL: { min: 12, max: 18 },
  BITS_ELITE: { min: 28, max: 35 },
  /** 강적을 이기면 받는 칩의 수 */
  ELITE_CHIPS: 2,
  BITS_BOSS: { min: 60, max: 60 },
  /** 전투 목표 (02 19절): 이 막의 일반 전투부터, 달성하면 받는 비트 */
  GOAL_FROM_ACT: 2,
  GOAL_BITS: 15,
  /** 받을 칩이 없을 때 대신 받는 비트 */
  NO_CHIP_BITS: 50,

  /** 판 기록에 남기는 최근 판 수 (02 21절) */
  RUN_HISTORY_MAX: 30,
  /** 오늘의 판의 기록을 남기는 날 수 (02 23절) */
  DAILY_MAX: 366,

  // ── 상점 (02 7.2) ──
  SHOP_CARD_COUNT: 5,
  SHOP_CHIP_COUNT: 2,
  SHOP_WEIGHTS: { common: 55, uncommon: 35, rare: 10 } as RarityWeights,
  SHOP_CARD_PRICE: { common: 45, uncommon: 70, rare: 130 } as RarityWeights,
  SHOP_CHIP_PRICE: 140,
  SHOP_REMOVE_BASE: 60,
  SHOP_REMOVE_STEP: 20,

  // ── 휴식 (02 7.3) ──
  REST_HEAL_PCT: 0.3,

  // ── 지도 (02 6절) ──
  MAP_ROWS: 7,
  MAP_COLS: 3,
  /** 한 행의 칸 수와 가중치 (2칸 또는 3칸, 반반) */
  MAP_ROW_SIZE_WEIGHTS: [
    { size: 2, weight: 1 },
    { size: 3, weight: 1 },
  ],
  /** 1행부터 7행까지 */
  MAP_ROW_RULES: [
    // 02 17.3에서 바꿈 (2026-12-24): 4행 고정 칸을 없애고, 2행은 2막부터 보통
    { weights: { battle: 100 }, encounterTier: 'easy' },
    {
      weights: { battle: 55, event: 35, treasure: 10 },
      encounterTier: 'easy',
      laterActTier: 'normal',
    },
    { weights: { battle: 45, elite: 30, event: 25 }, encounterTier: 'normal' },
    { weights: { treasure: 40, shop: 35, rest: 10, event: 15 } },
    { weights: { battle: 45, event: 30, elite: 25 }, encounterTier: 'normal' },
    { weights: { battle: 45, event: 25, shop: 20, treasure: 10 }, encounterTier: 'normal' },
    { weights: { rest: 100 } },
  ] as MapRowRule[],
  BOSS_ROW: 8,
  /** 일반 전투 칸에 약한 기세가 붙기 시작하는 막 (02 17.5) */
  NORMAL_AFFIX_FROM_ACT: 2,
  /** 일반 전투에서 같은 적의 행동이 엇갈리기 시작하는 막 (02 17.6) */
  STAGGER_FROM_ACT: 2,

  // ── 디지털 해저드 (02 13.6): 규칙마다 켜지는 단계와 수치 ──
  HAZARD_LEVEL: {
    enemyHp: 1,
    restHeal: 2,
    mapRows: 3,
    maxHp: 4,
    startCurse: 5,
    enemyDamage: 6,
    actClearHeal: 7,
    shopPrice: 8,
    bossHp: 9,
    rewardOffer: 10,
  },
  /** 퍼센트 정수로 계산 (부동소수 오차를 피함) */
  HAZARD_ENEMY_HP_PCT: 105,
  HAZARD_BOSS_HP_PCT: 110,
  HAZARD_REST_HEAL_PCT: 0.2,
  /** 지도 행(0부터)과 가중치 변화 */
  HAZARD_MAP_ROWS: [2, 4],
  HAZARD_MAP_ELITE_DELTA: 15,
  HAZARD_MAP_BATTLE_DELTA: -15,
  /** 강적이 늘어나는 단계(mapRows)부터 강적이 주는 칩의 수. 그전은 ELITE_CHIPS */
  HAZARD_ELITE_CHIPS: 1,
  HAZARD_MAX_HP_PCT: 90,
  HAZARD_START_CURSE: 'bug_data',
  HAZARD_ENEMY_DAMAGE_MULT: 1.05,
  HAZARD_ACT_CLEAR_HEAL_PCT: 0.3,
  HAZARD_SHOP_PRICE_PCT: 120,
  HAZARD_REWARD_OFFER_SIZE: 2,
  BOSS_COL: 1,
};

export type Constants = typeof constants;
