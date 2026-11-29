// 전투 무대의 적 칸 한 변(px). BattleScreen이 적마다 씀.

/** 적 칸에서 그림 말고 차지하는 높이 (인텐트·이름·HP·상태 줄, px) */
export const ENEMY_CHROME = 80;
/** 무대 아래쪽 파트너 줄(진화 버튼) 높이 (px) */
export const PARTNER_ROW = 64;
export const ENEMY_MIN_SIZE = 56;
/** 왼쪽 적일수록 이만큼씩 아래로 (대각선, px). 글 줄이 겹치지 않을 만큼 */
export const ENEMY_STAGGER = 20;
/**
 * 보스 칸은 일반 적 칸의 이 배수 (무대 높이 한도 안에서).
 * 필드 도트는 모두 같은 도트 크기(키 40칸 = 칸 높이)로 그려서, 키가 큰 일반 적(알로몬·아이스데블몬 등)과
 * 보스의 크기 차이가 거의 없어짐 → 보스 칸 자체를 키움 (2026-11-29 사용자 결정 "보스 크게").
 */
export const BOSS_SIZE_MULT = 1.35;

/**
 * 적이 적을수록 크게, 무대가 넓으면 크게(360px 폭에서 104/92/80, 480px에서 139/122/106).
 * 무대가 낮으면(작은 화면) 파트너 줄(진화 버튼)과 겹치지 않게 줄임. 보스는 BOSS_SIZE_MULT배.
 */
export function enemyBoxSize(
  fieldWidth: number,
  fieldHeight: number,
  enemyCount: number,
  boss = false,
): number {
  const widthFrac = enemyCount <= 1 ? 0.29 : enemyCount === 2 ? 0.255 : 0.22;
  const baseSize = Math.round(fieldWidth * widthFrac * (boss ? BOSS_SIZE_MULT : 1));
  const stagger = (enemyCount - 1) * ENEMY_STAGGER;
  return Math.max(
    ENEMY_MIN_SIZE,
    Math.min(baseSize, fieldHeight - ENEMY_CHROME - PARTNER_ROW - stagger),
  );
}
