import { describe, expect, it } from 'vitest';
import { runOne } from '../../src/sim/runner';

// 골든 값: 규칙이나 수치를 일부러 바꿨을 때만, 이유를 커밋 메시지에 적고 갱신합니다 (03 8.1).
// 마지막 갱신: 2026-12-26 2·3막 강적·보스 HP와 테이머 HP를 다시 맞춤 (docs/balance/M2.md "2·3막 턴 수 조정")
const GOLDEN_SEED_12345 = {
  won: true,
  battles: 16,
  finalHp: 50,
  deck: [
    'attack_plugin',
    'attack_plugin',
    'attack_plugin+',
    'attack_plugin+',
    'bite',
    'bite',
    'blue_card+',
    'blue_card+',
    'calumon',
    'charge',
    'evo_resonance+',
    'fire_ball',
    'guard',
    'guard',
    'guard',
    'guard',
    'heavy_strike',
    'heavy_strike',
    'kenta',
    'rock_breaker',
    'rock_breaker+',
    'speed_plugin+',
    'speed_plugin+',
    'strike',
    'strike',
    'strike',
    'sweep',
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
