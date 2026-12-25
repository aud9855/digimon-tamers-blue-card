// 전투 목표 (02 19절): 뽑기, 놓침, 달성
import { constants, getGoal, getGoals } from '../../data/index';
import { affixValue, requireRun } from '../helpers';
import { nextInt } from '../rng';
import type { BattleGoal, BattleState, GameEvent, GameState } from '../types';

/** 이 전투의 목표. 목표가 없는 전투면 undefined (난수도 쓰지 않음) */
export function pickGoal(state: GameState, kind: BattleState['kind']): BattleGoal | undefined {
  if (kind !== 'normal' || requireRun(state).act < constants.GOAL_FROM_ACT) return undefined;
  const goals = getGoals();
  const goal = goals[nextInt(state, 'goal', goals.length)];
  return goal && { id: goal.id, failed: false };
}

function failGoal(state: GameState, events: GameEvent[]): void {
  const goal = state.battle?.goal;
  if (!goal || goal.failed) return;
  goal.failed = true;
  events.push({ type: 'goalFailed', goalId: goal.id });
}

/** HP를 잃었을 때 */
export function goalOnHpLost(state: GameState, events: GameEvent[]): void {
  const goal = state.battle?.goal;
  if (goal && getGoal(goal.id).noHpLoss) failGoal(state, events);
}

/** 턴이 시작될 때: 정한 턴 수를 넘었으면 놓침 */
export function goalOnTurnStart(state: GameState, events: GameEvent[]): void {
  const battle = state.battle;
  if (!battle?.goal) return;
  const { maxTurns } = getGoal(battle.goal.id);
  if (maxTurns && battle.turn > affixValue(maxTurns, requireRun(state).act)) {
    failGoal(state, events);
  }
}

/** 이겼을 때의 결과 */
export function goalResult(goal: BattleGoal): { achieved: boolean; bits: number } {
  const achieved = !goal.failed && (!getGoal(goal.id).signatureFinish || goal.bySignature === true);
  return { achieved, bits: achieved ? constants.GOAL_BITS : 0 };
}
