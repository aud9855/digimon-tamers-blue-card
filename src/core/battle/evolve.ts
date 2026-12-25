// 02 3.7 진화
import { constants, getForm, getTamer, hasForm } from '../../data/index';
import { formTempHp, nextStage, requireBattle, requireRun, stageIndex } from '../helpers';
import { evolveCostDelta, evolveWaitBonus, triggerChips } from '../chips';
import { gaugeOf, setGauge } from '../passive';
import { winIfCleared } from './outcome';
import type { GameEvent, GameState, Stage } from '../types';
import { createTempCards } from './piles';

/**
 * 비용 공식만 (02 3.7). 칩 보정과 freeEvolve는 evolveCost가 더합니다.
 * cost = EVOLVE_BASE_COST[next] - (index(maxStage) - index(next))
 */
export function baseEvolveCost(next: Stage, maxStage: Stage): number {
  const base = constants.EVOLVE_BASE_COST[next];
  if (base === undefined) throw new Error(`진화 비용이 없는 단계: ${next}`);
  return base - (stageIndex(maxStage) - stageIndex(next));
}

/** 지금 진화 비용. 진화할 다음 단계가 열려 있지 않으면 null */
/**
 * 다음에 진화할 단계: 그 계열에 형태가 있는 다음 단계 (02 13.3).
 * 열린 최고 단계를 넘거나 폭주 중이면 null.
 */
export function nextEvolveStage(state: GameState): Stage | null {
  const battle = state.battle;
  if (!battle || battle.rampage) return null;
  const run = requireRun(state);
  const line = getTamer(run.tamerId).line;
  let next = nextStage(battle.stage);
  while (next && !hasForm(line, next)) next = nextStage(next);
  if (!next || stageIndex(next) > stageIndex(run.maxStage)) return null;
  return next;
}

export function evolveCost(state: GameState): number | null {
  if (state.phase !== 'battle' || !state.battle) return null;
  const run = requireRun(state);
  const battle = state.battle;
  const next = nextEvolveStage(state);
  if (!next) return null;
  if (battle.freeEvolve) return 0;
  // 건너뛴 단계마다 +1 (02 13.3)
  const skipped = stageIndex(next) - stageIndex(battle.stage) - 1;
  const skip = skipped * constants.SKIP_EVOLVE_COST;
  // 기다린 턴 할인 (02 3.7): 할인으로는 1 아래로 안 감
  const perTurn =
    constants.EVOLVE_WAIT_DISCOUNT +
    evolveWaitBonus(state) +
    (skipped > 0 ? constants.SKIP_EVOLVE_WAIT_BONUS : 0);
  const waited = Math.max(1, baseEvolveCost(next, run.maxStage) - perTurn * (battle.turn - 1));
  return Math.max(0, waited + skip + evolveCostDelta(state));
}

/** 조건: 국면 battle, stage < maxStage, 비용을 낼 수 있음 */
export function canEvolve(state: GameState): boolean {
  const cost = evolveCost(state);
  if (cost === null || !state.battle) return false;
  return state.battle.memory - cost >= -constants.MAX_OVERDRAW;
}

/** 02 3.7 처리 순서 */
export function evolve(state: GameState, events: GameEvent[]): void {
  const battle = requireBattle(state);
  const run = requireRun(state);
  const cost = evolveCost(state);
  const next = nextEvolveStage(state);
  if (cost === null || !next) throw new Error('진화할 수 없습니다');
  const from = battle.stage;

  // 1.
  battle.memory -= cost;
  battle.freeEvolve = false;
  events.push({ type: 'memoryChanged', memory: battle.memory });
  // 2. 형태가 그 단계의 형태로 바뀜
  battle.stage = next;
  const form = getForm(getTamer(run.tamerId).line, next);
  // 3.
  const tempHp = formTempHp(state, form);
  battle.tempHp += tempHp;
  events.push({ type: 'evolved', from, to: next, cost, tempHpGained: tempHp, formId: form.id });
  // 4. 필살기를 임시 카드로 손패에 (가득이면 버림 더미)
  if (form.signatureCardId) createTempCards(state, events, form.signatureCardId, 'hand', 1);
  // 5.
  battle.evolvedThisTurn = true;
  battle.evolveCount += 1;
  // 과열: 새 형태가 주는 열기 (02 18.2)
  setGauge(state, events, gaugeOf(state) + (form.passive?.heat?.onEvolve ?? 0));
  // 6.
  triggerChips(state, events, 'onEvolve');
  winIfCleared(state, events);
}
