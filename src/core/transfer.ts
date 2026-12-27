// 기록 옮기기 (02 22절): 두 기기의 프로필을 합침. 게임 상태와 무관한 순수 함수
import { getAchievements, getChips, getEnemies, getForms, getTamers, meta } from '../data/index';
import { backfillAchievements } from './achievements';
import { cloneState } from './clone';
import { isCosmeticOpen } from './cosmetics';
import { unlockTamersByWins } from './meta';
import type { CosmeticKind, Profile } from './types';

/** 밖에서 온 값이므로 0 이상의 정수만 셈으로 인정 */
function count(value: unknown): number {
  return Number.isSafeInteger(value) ? Math.max(0, value as number) : 0;
}

/** 내 목록에, 가져온 것 중 지금 데이터에 있는 것을 더함 */
function union<T extends string>(mine: T[], theirs: readonly T[], known: readonly T[]): T[] {
  return [...mine, ...known.filter((id) => theirs.includes(id) && !mine.includes(id))];
}

/**
 * 가져온 프로필을 내 프로필에 합침. 내 기록은 줄지 않고, 여러 번 합쳐도 결과가 같음.
 * 판 수는 더하지 않고 많은 쪽을 남김 (같은 코드를 다시 가져와도 부풀지 않게)
 */
export function mergeProfiles(mine: Profile, theirs: Profile): Profile {
  const next = cloneState(mine);
  for (const { id } of getTamers()) {
    const other = theirs.runs[id];
    if (!other) continue;
    const now = next.runs[id] ?? { played: 0, won: 0 };
    const won = Math.max(now.won, count(other.won));
    const played = Math.max(now.played, count(other.played), won);
    if (played > 0) next.runs[id] = { played, won };
  }
  const { unlocks, codex } = next;
  unlocks.tamers = union(
    unlocks.tamers,
    theirs.unlocks.tamers,
    getTamers().map((t) => t.id),
  );
  unlocks.startChips = union(
    unlocks.startChips,
    theirs.unlocks.startChips,
    getChips()
      .filter((c) => c.start)
      .map((c) => c.id),
  );
  const hazard = Math.min(meta.maxHazard, count(theirs.unlocks.hazard));
  unlocks.hazard = Math.max(unlocks.hazard, hazard);
  unlockTamersByWins(next);
  codex.forms = union(
    codex.forms,
    theirs.codex.forms,
    getForms().map((f) => f.id),
  );
  codex.enemies = union(
    codex.enemies,
    theirs.codex.enemies,
    getEnemies().map((e) => e.id),
  );
  next.achievements = union(
    next.achievements,
    theirs.achievements,
    getAchievements().map((a) => a.id),
  );
  const merged = backfillAchievements(next);
  const cosmetics = { ...merged.cosmetics };
  for (const kind of Object.keys(cosmetics) as CosmeticKind[]) {
    const id = theirs.cosmetics[kind];
    if (cosmetics[kind] === null && id && isCosmeticOpen(merged, kind, id)) cosmetics[kind] = id;
  }
  return { ...merged, cosmetics };
}
