// 전투 무대 적 배치 (src/ui/enemyBoxSize.ts): 적 수·무대 크기, 보스는 더 크게, 낮은 무대는 압축
import { describe, expect, it } from 'vitest';
import {
  BOSS_SIZE_MULT,
  ENEMY_CHROME,
  ENEMY_CHROME_COMPACT,
  ENEMY_MIN_SIZE,
  ENEMY_STAGGER,
  PARTNER_ROW,
  enemyLayout,
} from '../../src/ui/enemyBoxSize';

const normals = (n: number) => Array.from({ length: n }, () => false);

describe('enemyLayout', () => {
  it('적이 적을수록 크게 (360px 폭, 높은 무대)', () => {
    expect(enemyLayout(360, 1000, normals(1)).sizes).toEqual([104]);
    expect(enemyLayout(360, 1000, normals(2)).sizes).toEqual([92, 92]);
    expect(enemyLayout(360, 1000, normals(3))).toEqual({
      sizes: [79, 79, 79],
      compact: false,
      stagger: ENEMY_STAGGER,
    });
  });

  it('보스는 일반 적 칸의 BOSS_SIZE_MULT배', () => {
    expect(enemyLayout(360, 1000, [true]).sizes).toEqual([Math.round(360 * 0.29 * BOSS_SIZE_MULT)]);
    const [boss, normal] = enemyLayout(360, 1000, [true, false]).sizes;
    expect(boss).toBeGreaterThan(normal!);
  });

  it('보통 배치가 딱 들어가는 높이까지는 그대로, 1px만 모자라도 압축', () => {
    const fits = 79 + ENEMY_CHROME + 2 * ENEMY_STAGGER + PARTNER_ROW;
    expect(enemyLayout(360, fits, normals(3)).compact).toBe(false);
    expect(enemyLayout(360, fits - 1, normals(3)).compact).toBe(true);
  });

  it('압축하면 그림보다 대각선 간격을 먼저 줄임', () => {
    const height = 79 + ENEMY_CHROME_COMPACT + PARTNER_ROW + 10;
    expect(enemyLayout(360, height, normals(3))).toEqual({
      sizes: [79, 79, 79],
      compact: true,
      stagger: 5,
    });
    expect(enemyLayout(360, height - 20, normals(3))).toEqual({
      sizes: [69, 69, 69],
      compact: true,
      stagger: 0,
    });
  });

  it('무대가 낮아도 가장 아래 적까지 파트너 줄 위에서 끝남 (보스도)', () => {
    const lowest = PARTNER_ROW + ENEMY_CHROME_COMPACT + ENEMY_MIN_SIZE;
    for (let height = lowest; height <= 600; height++) {
      for (const bosses of [[true], [true, false], ...[1, 2, 3].map(normals)]) {
        const { sizes, compact, stagger } = enemyLayout(360, height, bosses);
        const chrome = compact ? ENEMY_CHROME_COMPACT : ENEMY_CHROME;
        const bottom = Math.max(...sizes) + chrome + (bosses.length - 1) * stagger;
        expect(bottom, `높이 ${height}, 적 ${bosses.length}`).toBeLessThanOrEqual(
          height - PARTNER_ROW,
        );
      }
    }
  });

  it('아무리 낮아도 최소 크기는 지킴', () => {
    expect(enemyLayout(360, 100, [true]).sizes).toEqual([ENEMY_MIN_SIZE]);
  });
});
