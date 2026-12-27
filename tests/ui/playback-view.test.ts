// 재생이 끝난 화면 상태가 진짜 상태와 같은지: 봇이 한 판을 하는 동안 전투의 모든 행동에서 견줌
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  cloneState,
  createInitialState,
  fullUnlocks,
  getLegalActions,
  type GameState,
  type TamerId,
} from '../../src/core/index';
import { getTamers } from '../../src/data/index';
import { greedyPolicy } from '../../src/sim/policies/greedy';
import { createSimRng } from '../../src/sim/rng';
import { applyEventToView } from '../../src/ui/playback';

/** 재생 중에 보이는 수치 (카드 더미는 재생이 끝난 뒤에 맞춤) */
function shown(state: GameState) {
  const b = state.battle!;
  return {
    hp: state.run!.hp,
    shield: b.shield,
    tempHp: b.tempHp,
    memory: b.memory,
    statuses: b.statuses,
    gauge: b.gauge ?? 0,
    enemies: b.enemies.map((e) => ({
      hp: e.hp,
      shield: e.shield,
      accel: e.accel,
      alive: e.alive,
      statuses: e.statuses,
      intent: e.intentMoveId,
    })),
  };
}

function playRun(tamerId: TamerId, seed: number): { checked: number; decayed: number } {
  const ctx = { rng: createSimRng(seed), tamerId, evolve: 'asap' as const, hazard: 0 };
  let state = createInitialState(seed, fullUnlocks());
  let checked = 0;
  let decayed = 0;
  for (let n = 0; n < 5000; n++) {
    const legal = getLegalActions(state);
    if (legal.length === 0) break;
    const before = state;
    const action = greedyPolicy(state, legal, ctx);
    const result = applyAction(state, action);
    state = result.state;
    if (before.phase !== 'battle' || state.phase !== 'battle') continue;
    const view = cloneState(before);
    for (const e of result.events) {
      applyEventToView(view, e);
      if (e.type === 'decayed') decayed++;
    }
    expect(shown(view), `시드 ${seed}, 행동 ${n} ${JSON.stringify(action)}`).toEqual(shown(state));
    checked++;
  }
  return { checked, decayed };
}

describe('재생이 끝난 화면 상태 (03 4.1)', () => {
  it.each(getTamers().map((t) => t.id))('%s: 한 판 내내 진짜 상태와 같음', (tamerId) => {
    const { checked, decayed } = playRun(tamerId, 3);
    expect(checked).toBeGreaterThan(20);
    expect(decayed).toBeGreaterThan(0);
  });
});
