// 02 3.2 전투 시작
import { constants, getEncounter } from '../../data/index';
import {
  affixFor,
  affixValue,
  emptyStatuses,
  hasKeyword,
  hazardOn,
  pctFloor,
  requireRun,
} from '../helpers';
import { triggerChips } from '../chips';
import { applyMutationPct } from '../mutation';
import { shuffle } from '../rng';
import { winIfCleared } from './outcome';
import type { BattleState, EnemyState, GameEvent, GameState } from '../types';
import { createEnemy } from './enemy';
import { applyStatus } from './effects';
import { createTempCards } from './piles';
import { setPhase } from '../phase';
import { pickGoal } from './goal';
import { startPlayerTurn } from './turn';

/** 해저드 1·9: 적의 최대 HP (02 13.6) */
function hazardEnemy(state: GameState, enemy: EnemyState, kind: BattleState['kind']): EnemyState {
  if (!hazardOn(state, 'enemyHp')) return enemy;
  let maxHp = pctFloor(enemy.maxHp, constants.HAZARD_ENEMY_HP_PCT);
  if (kind === 'boss' && hazardOn(state, 'bossHp')) {
    maxHp = Math.floor(
      (enemy.maxHp * constants.HAZARD_ENEMY_HP_PCT * constants.HAZARD_BOSS_HP_PCT) / 10000,
    );
  }
  return { ...enemy, maxHp, hp: maxHp };
}

/** 변이 enemyHpPct: 해저드 계산 뒤에 적의 최대 HP (02 15.1) */
function mutationEnemy(state: GameState, enemy: EnemyState): EnemyState {
  const maxHp = applyMutationPct(state, 'enemyHpPct', enemy.maxHp);
  return maxHp === enemy.maxHp ? enemy : { ...enemy, maxHp, hp: maxHp };
}

/** 기세 거대: 해저드·변이 뒤에 최대 HP (02 17.1) */
function affixEnemy(
  enemy: EnemyState,
  affixId: string | undefined,
  kind: BattleState['kind'],
  act: number,
): EnemyState {
  if (!affixId) return enemy;
  const pct = affixValue(affixFor(affixId, kind).maxHpPct, act);
  const maxHp = pct === 0 ? enemy.maxHp : pctFloor(enemy.maxHp, 100 + pct);
  return { ...enemy, maxHp, hp: maxHp, affixId };
}

/** 기세의 전투 시작 효과: 힘, 플레이어 상태, 임시 카드 (02 17.1) */
function applyAffixStart(state: GameState, events: GameEvent[]): void {
  const battle = state.battle;
  const act = requireRun(state).act;
  if (!battle) return;
  battle.enemies.forEach((enemy, enemyIndex) => {
    if (!enemy.affixId) return;
    const affix = affixFor(enemy.affixId, battle.kind);
    const strength = affixValue(affix.strength, act);
    if (strength > 0) applyStatus(state, events, enemyIndex, 'strength', strength);
    if (affix.playerStatus) {
      const amount = affixValue(affix.playerStatus.amount, act);
      if (amount > 0) applyStatus(state, events, 'player', affix.playerStatus.status, amount);
    }
    if (affix.addCards) {
      const count = affixValue(affix.addCards.count, act);
      if (count > 0) createTempCards(state, events, affix.addCards.cardId, 'draw', count);
    }
  });
}

/** 조우의 적 만들기. 2막부터 일반 전투의 같은 적은 순환 위치를 엇갈리게 (02 17.6) */
function createEnemies(
  state: GameState,
  ids: readonly string[],
  kind: BattleState['kind'],
  affixId: string | undefined,
): EnemyState[] {
  const { act } = requireRun(state);
  const stagger = kind === 'normal' && act >= constants.STAGGER_FROM_ACT;
  return ids.map((id, i) => {
    const order = stagger ? ids.slice(0, i).filter((other) => other === id).length : 0;
    const enemy = mutationEnemy(state, hazardEnemy(state, createEnemy(id, order), kind));
    return affixEnemy(enemy, affixId, kind, act);
  });
}

export function startBattle(
  state: GameState,
  events: GameEvent[],
  encounterId: string,
  kind: BattleState['kind'],
  affixId?: string,
): void {
  const run = requireRun(state);
  const encounter = getEncounter(encounterId);
  const firstStage = constants.STAGE_ORDER[0];
  if (!firstStage) throw new Error('STAGE_ORDER가 비었습니다');

  // 2. 덱을 복사해 섞고, innate 카드는 맨 위(배열의 끝)로
  const shuffled = shuffle(
    state,
    'battle',
    run.deck.map((c) => ({ ...c })),
  );
  const drawPile = [
    ...shuffled.filter((c) => !hasKeyword(c, 'innate')),
    ...shuffled.filter((c) => hasKeyword(c, 'innate')),
  ];

  // 1·3. 플레이어 초기값, 적 만들기
  state.battle = {
    kind,
    encounterId,
    hpAtStart: run.hp,
    evolveCount: 0,
    turn: 0,
    memory: 0,
    stage: firstStage,
    shield: 0,
    tempHp: 0,
    statuses: emptyStatuses(),
    evolvedThisTurn: false,
    freeEvolve: false,
    cardsPlayedThisTurn: 0,
    rampage: false,
    handChoice: null,
    drawPile,
    hand: [],
    discardPile: [],
    exhaustPile: [],
    companions: [],
    enemies: createEnemies(state, encounter.enemies, kind, affixId),
  };
  state.pending = null;
  setPhase(state, events, 'battle');
  events.push({ type: 'battleStarted', encounterId });
  state.battle.enemies.forEach((enemy, enemyIndex) =>
    events.push({ type: 'enemyIntent', enemyIndex, moveId: enemy.intentMoveId }),
  );

  // 3 다음: 전투 목표 (02 19.1), 기세 (02 17.1)
  const goal = pickGoal(state, kind);
  if (goal) state.battle.goal = goal;
  applyAffixStart(state, events);
  // 4.
  triggerChips(state, events, 'onBattleStart');
  if (winIfCleared(state, events)) return;
  // 5.
  startPlayerTurn(state, events);
}
