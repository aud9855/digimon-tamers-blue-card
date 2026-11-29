// 전투 무대 적 칸 크기 (src/ui/enemyBoxSize.ts): 적 수·무대 크기, 보스는 더 크게
import { describe, expect, it } from 'vitest';
import {
  BOSS_SIZE_MULT,
  ENEMY_CHROME,
  ENEMY_MIN_SIZE,
  PARTNER_ROW,
  enemyBoxSize,
} from '../../src/ui/enemyBoxSize';

describe('enemyBoxSize', () => {
  it('적이 적을수록 크게 (360px 폭, 높은 무대)', () => {
    expect(enemyBoxSize(360, 1000, 1)).toBe(104);
    expect(enemyBoxSize(360, 1000, 2)).toBe(92);
    expect(enemyBoxSize(360, 1000, 3)).toBe(79);
  });

  it('보스는 일반 적 칸의 BOSS_SIZE_MULT배', () => {
    expect(enemyBoxSize(360, 1000, 1, true)).toBe(Math.round(360 * 0.29 * BOSS_SIZE_MULT));
    expect(enemyBoxSize(360, 1000, 1, true)).toBeGreaterThan(enemyBoxSize(360, 1000, 1));
  });

  it('무대가 낮으면 파트너 줄과 겹치지 않게 줄이고(보스도), 최소 크기는 지킴', () => {
    const limit = 260 - ENEMY_CHROME - PARTNER_ROW;
    expect(enemyBoxSize(360, 260, 1, true)).toBe(limit);
    expect(enemyBoxSize(360, 100, 1, true)).toBe(ENEMY_MIN_SIZE);
  });
});
