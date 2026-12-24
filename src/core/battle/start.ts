// 02 3.2 전투 시작
import { constants, getAffix, getEncounter } from '../../data/index';
import { affixValue, emptyStatuses, hasKeyword, hazardOn, pctFloor, requireRun } from '../helpers';
import { triggerChips } from '../chips';
import { applyMutationPct } from '../mutation';
import { shuffle } from '../rng';
import { winIfCleared } from './outcome';
import type { BattleState, EnemyState, GameEvent, GameState } from '../types';
import { createEnemy } from './enemy';
import { applyStatus } from './effects';
import { createTempCards } from './piles';
import { setPhase } from '../phase';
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
function affixEnemy(enemy: EnemyState, affixId: string | undefined, act: number): EnemyState {
  if (!affixId) return enemy;
  const pct = affixValue(getAffix(affixId).maxHpPct, act);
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
    const affix = getAffix(enemy.affixId);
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
    enemies: encounter.enemies.map((id) =>
      affixEnemy(mutationEnemy(state, hazardEnemy(state, createEnemy(id), kind)), affixId, run.act),
    ),
  };
  state.pending = null;
  setPhase(state, events, 'battle');
  events.push({ type: 'battleStarted', encounterId });
  state.battle.enemies.forEach((enemy, enemyIndex) =>
    events.push({ type: 'enemyIntent', enemyIndex, moveId: enemy.intentMoveId }),
  );

  // 3 다음: 기세 (02 17.1)
  applyAffixStart(state, events);
  // 4.
  triggerChips(state, events, 'onBattleStart');
  if (winIfCleared(state, events)) return;
  // 5.
  startPlayerTurn(state, events);
}
