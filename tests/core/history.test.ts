// 02 21절 판 기록: 끝난 판의 요약
import { describe, expect, it } from 'vitest';
import { applyAction, createInitialState, summarizeRun } from '../../src/core/index';
import type { GameEvent, GameState } from '../../src/core/index';
import { getChip, getEncounter } from '../../src/data/index';
import { botAction } from '../../src/ui/debug';

/** 봇으로 판을 끝까지. 마지막 행동의 상태와 일을 돌려줌 */
function playOut(seed: number): { state: GameState; events: GameEvent[] } {
  let state = createInitialState(seed);
  let events: GameEvent[] = [];
  for (let i = 0; i < 5000; i++) {
    const action = botAction(state);
    if (!action) break;
    ({ state, events } = applyAction(state, action));
  }
  return { state, events };
}

/** 이긴 판과 진 판 하나씩 */
function findRun(phase: 'runWon' | 'runLost') {
  for (let seed = 1; seed <= 40; seed++) {
    const end = playOut(seed);
    if (end.state.phase === phase) return end;
  }
  throw new Error(`${phase} 판을 찾지 못함`);
}

describe('판 기록의 요약 (02 21절)', () => {
  it('끝나지 않은 판은 요약하지 않는다', () => {
    const title = createInitialState(1);
    expect(summarizeRun(title, [])).toBeNull();
    const { state, events } = applyAction(title, { type: 'startRun', tamerId: 'takato' });
    expect(summarizeRun(state, events)).toBeNull();
  });

  it('이긴 판: 판의 값을 그대로 옮기고 상태는 바꾸지 않는다', () => {
    const { state, events } = findRun('runWon');
    const copy = structuredClone(state);
    const summary = summarizeRun(state, events)!;
    const run = state.run!;
    expect(state).toEqual(copy);
    expect(summary).toMatchObject({
      seed: state.seed,
      tamerId: run.tamerId,
      won: true,
      act: run.act,
      hp: run.hp,
      maxHp: run.maxHp,
      bits: run.bits,
      hazard: 0,
      encounterId: null,
    });
    expect(summary.deck).toHaveLength(run.deck.length);
    expect(summary.chips).toEqual(run.chips.filter((id) => !getChip(id).hidden));
  });

  it('진 판: 진 전투를 적고 HP는 0 아래로 적지 않는다', () => {
    const { state, events } = findRun('runLost');
    const summary = summarizeRun(state, events)!;
    expect(summary.won).toBe(false);
    expect(summary.hp).toBe(0);
    expect(getEncounter(summary.encounterId!).enemies.length).toBeGreaterThan(0);
  });
});
