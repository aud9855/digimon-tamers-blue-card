// 전투 무대의 적 배치(px): 그림 칸 크기, 압축 여부, 대각선 간격. BattleScreen이 씀.
// 겹침은 e2e(scripts/e2e/overlap.mjs)가 모든 조우에서 확인합니다.

/** 보통 배치에서 그림 말고 차지하는 높이 (행동·이름 두 줄·기세·HP·상태) */
export const ENEMY_CHROME = 126;
/** 압축 배치에서 그림 말고 차지하는 높이 (행동·이름 한 줄·HP 막대·상태) */
export const ENEMY_CHROME_COMPACT = 61;
/** 무대 아래쪽 파트너 줄: 정보 판 73 + 그 위에 걸친 게이지 이름표 16, 무대 위 여백 4 */
export const PARTNER_ROW = 93;
export const ENEMY_MIN_SIZE = 48;
/** 왼쪽 적일수록 이만큼씩 아래로 (대각선). 압축 배치에서는 남는 만큼만 */
export const ENEMY_STAGGER = 20;
/**
 * 보스 칸은 일반 적 칸의 이 배수 (무대 높이 한도 안에서).
 * 필드 도트는 모두 같은 도트 크기(키 40칸 = 칸 높이)로 그려서, 키가 큰 일반 적(알로몬·아이스데블몬 등)과
 * 보스의 크기 차이가 거의 없어짐 → 보스 칸 자체를 키움 (2026-11-29 사용자 결정 "보스 크게").
 */
export const BOSS_SIZE_MULT = 1.35;

export interface EnemyLayout {
  /** 적마다 그림 칸 한 변 */
  sizes: number[];
  /** 무대가 낮아 글 줄을 줄인 배치 */
  compact: boolean;
  /** 적 하나마다의 대각선 간격 */
  stagger: number;
}

/**
 * 적이 적을수록 크게, 무대가 넓으면 크게(360px 폭에서 104/92/79). 보스는 BOSS_SIZE_MULT배.
 * 보통 배치로 파트너 줄과 겹치면 압축 배치로 바꾸고, 그래도 모자라면 대각선 간격, 그림 순으로 줄임.
 */
export function enemyLayout(
  fieldWidth: number,
  fieldHeight: number,
  bosses: readonly boolean[],
): EnemyLayout {
  const count = bosses.length;
  const widthFrac = count <= 1 ? 0.29 : count === 2 ? 0.255 : 0.22;
  const base = bosses.map((b) => Math.round(fieldWidth * widthFrac * (b ? BOSS_SIZE_MULT : 1)));
  const tallest = Math.max(0, ...base);
  const gaps = Math.max(0, count - 1);
  const room = fieldHeight - PARTNER_ROW;
  if (tallest + ENEMY_CHROME + gaps * ENEMY_STAGGER <= room) {
    return { sizes: base, compact: false, stagger: ENEMY_STAGGER };
  }
  const limit = Math.max(ENEMY_MIN_SIZE, room - ENEMY_CHROME_COMPACT);
  const sizes = base.map((s) => Math.min(s, limit));
  const left = Math.max(0, limit - Math.max(0, ...sizes));
  const stagger = gaps === 0 ? 0 : Math.min(ENEMY_STAGGER, Math.floor(left / gaps));
  return { sizes, compact: true, stagger };
}
