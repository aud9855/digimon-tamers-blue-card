import { describe, expect, it } from 'vitest';
import { runOne } from '../../src/sim/runner';

// 골든 값: 규칙이나 수치를 일부러 바꿨을 때만, 이유를 커밋 메시지에 적고 갱신합니다 (03 8.1).
// 마지막 갱신: 2026-12-25 형태 패시브와 그에 맞춘 카드·형태·HP 수치 (02 18절)
const GOLDEN_SEED_12345 = {
  won: true,
  battles: 16,
  finalHp: 36,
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
