// 02 22절 기록 옮기기: 프로필 합치기
import { describe, expect, it } from 'vitest';
import { createProfile, mergeProfiles, type Profile } from '../../src/core/index';
import { getCosmetics, meta } from '../../src/data/index';

const profile = (over: Partial<Profile> = {}): Profile => ({ ...createProfile(), ...over });

const A = profile({
  runs: { takato: { played: 5, won: 1 }, rika: { played: 1, won: 0 } },
  unlocks: { ...createProfile().unlocks, hazard: 1 },
  codex: { forms: ['guilmon'], enemies: [] },
  achievements: ['win_takato', 'swift_boss'],
});
const B = profile({
  runs: { takato: { played: 3, won: 0 }, henry: { played: 2, won: 1 } },
  unlocks: { ...createProfile().unlocks, hazard: 4 },
  codex: { forms: ['guilmon', 'growlmon'], enemies: [] },
  achievements: ['win_henry'],
});

describe('프로필 합치기 (02 22절)', () => {
  it('목록은 모으고, 판 수와 해저드는 큰 쪽을 남긴다', () => {
    const m = mergeProfiles(A, B);
    expect(m.runs).toEqual({
      takato: { played: 5, won: 1 },
      rika: { played: 1, won: 0 },
      henry: { played: 2, won: 1 },
    });
    expect(m.unlocks.hazard).toBe(4);
    expect(m.codex.forms).toEqual(['guilmon', 'growlmon']);
    // hazard_3은 열린 단계(4)로 인정되는 업적 (02 20.1)
    expect([...m.achievements].sort()).toEqual([
      'hazard_3',
      'swift_boss',
      'win_henry',
      'win_takato',
    ]);
  });

  it('여러 번 합쳐도 같고, 받은 프로필들은 바뀌지 않는다', () => {
    const [a, b] = [structuredClone(A), structuredClone(B)];
    const once = mergeProfiles(A, B);
    expect(mergeProfiles(once, B)).toEqual(once);
    expect(mergeProfiles(once, A)).toEqual(once);
    expect([A, B]).toEqual([a, b]);
  });

  it('합친 승리 수로 열리는 테이머가 바로 열린다', () => {
    const { tamers } = mergeProfiles(A, B).unlocks;
    expect(tamers).toEqual(
      expect.arrayContaining([...meta.firstWinTamers, ...meta.secondWinTamers]),
    );
    for (const id of meta.thirdWinTamers) expect(tamers).not.toContain(id);
  });

  it('모르는 id와 이상한 수는 받지 않는다', () => {
    const bad = {
      ...B,
      runs: {
        takato: { played: 'x', won: -3 },
        rika: { played: 1.5, won: NaN },
        nobody: { played: 9, won: 9 },
      },
      unlocks: { tamers: ['nobody'], startChips: ['없는 칩'], hazard: 1e9 + 0.5 },
      codex: { forms: ['없음', 3], enemies: ['없음'] },
      achievements: ['없는 업적'],
    } as unknown as Profile;
    const m = mergeProfiles(createProfile(), bad);
    expect(m).toEqual(createProfile());
    const high = { ...B, unlocks: { ...B.unlocks, hazard: 999 } };
    expect(mergeProfiles(A, high).unlocks.hazard).toBe(meta.maxHazard);
  });

  it('꾸미기: 이 기기에서 고른 것을 지키고, 기본이면 열린 것만 가져온다', () => {
    const back = getCosmetics().find((c) => c.id === 'back_henry')!;
    const other = { ...B, cosmetics: { cardBack: back.id, title: 'title_mutant' } };
    expect(mergeProfiles(A, other).cosmetics).toEqual({ cardBack: 'back_henry', title: null });
    const mine = { ...A, cosmetics: { cardBack: 'back_takato', title: null } };
    expect(mergeProfiles(mine, other).cosmetics.cardBack).toBe('back_takato');
  });
});
