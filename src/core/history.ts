// 판 기록 (02 21절): 끝난 판을 한 줄로 요약. 게임 상태는 읽기만 하는 순수 함수
import { getChip } from '../data/index';
import { totalNodesVisited } from './run/act';
import type { GameEvent, GameState, RunSummary } from './types';

/** 끝난 판(runWon·runLost)의 요약. 끝나지 않은 판이면 null */
export function summarizeRun(state: GameState, events: readonly GameEvent[]): RunSummary | null {
  const run = state.run;
  if (!run || (state.phase !== 'runWon' && state.phase !== 'runLost')) return null;
  const lost = events.find((e) => e.type === 'battleEnded' && !e.won);
  return {
    seed: state.seed,
    tamerId: run.tamerId,
    won: state.phase === 'runWon',
    act: run.act,
    nodes: totalNodesVisited(state),
    hp: Math.max(0, run.hp),
    maxHp: run.maxHp,
    bits: run.bits,
    maxStage: run.maxStage,
    hazard: run.hazard,
    mutation: run.mutation,
    chips: run.chips.filter((id) => !getChip(id).hidden),
    deck: run.deck.map((c) => ({ defId: c.defId, upgraded: c.upgraded })),
    encounterId: lost?.type === 'battleEnded' ? lost.encounterId : null,
  };
}
