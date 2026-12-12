import { describe, expect, it } from 'vitest';
import { runOne } from '../../src/sim/runner';

// 골든 값: 규칙이나 수치를 일부러 바꿨을 때만, 이유를 커밋 메시지에 적고 갱신합니다 (03 8.1).
// 마지막 갱신: 2026-12-12 보상 칩 연쇄 회로 추가 (칩 뽑기 후보가 바뀌어 이 시드는 2막에서 짐)
const GOLDEN_SEED_12345 = {
  won: false,
  battles: 9,
  finalHp: -6,
  deck: [
    'bite',
    'blue_card',
    'bug_data',
    'digital_hazard',
    'evo_resonance',
    'fire_ball',
    'guard',
    'guard',
    'guard',
    'guard',
    'heavy_strike',
    'heavy_strike',
    'rage',
    'rage+',
    'rampage_scar',
    'rock_breaker',
    'rock_breaker+',
    'strike',
    'strike',
    'strike',
    'strike',
    'sweep',
    'tackle',
  ],
};

describe('골든 (03 8절)', () => {
  it('시드 12345 greedy 판의 요약이 저장된 값과 같다', () => {
    const record = runOne(12345, { policy: 'greedy', tamerId: 'takato', evolve: 'asap' });
    const run = record.finalState.run;
    expect({
      won: record.won,
      battles: record.battles.length,
      finalHp: run?.hp,
      deck: run?.deck.map((c) => (c.upgraded ? `${c.defId}+` : c.defId)).sort(),
    }).toEqual(GOLDEN_SEED_12345);
  });
});
