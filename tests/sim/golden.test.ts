import { describe, expect, it } from 'vitest';
import { runOne } from '../../src/sim/runner';

// 골든 값: 규칙이나 수치를 일부러 바꿨을 때만, 이유를 커밋 메시지에 적고 갱신합니다 (03 8.1).
// 마지막 갱신: 2026-12-27 이벤트 10개를 더하고 본 이벤트를 빼서 지도가 달라짐 (docs/balance/M2.md "이벤트 30개")
const GOLDEN_SEED_12345 = {
  won: false,
  battles: 10,
  finalHp: 0,
  deck: [
    'calumon+',
    'fire_ball',
    'guard',
    'guard',
    'guard',
    'guard',
    'heavy_strike',
    'heavy_strike',
    'heavy_strike+',
    'hyper_wing',
    'hyper_wing',
    'kenta',
    'rage',
    'rock_breaker',
    'rock_breaker+',
    'strike',
    'strike',
    'strike',
    'strike',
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
