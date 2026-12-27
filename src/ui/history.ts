// 판 기록의 목록과 저장 형식 (02 21절). 요약은 core의 summarizeRun이 만들고, 끝난 때만 여기서 붙임
import type { RunSummary, TamerId } from '../core/index';
import { constants, getCard, getChip, getEncounter, getMutation, getTamer } from '../data/index';
import { renameSavedIds } from './saveRenames';

export interface HistoryEntry extends RunSummary {
  /** 끝난 때 (ms). 목록에서 기록을 가리키는 값으로도 씀 */
  endedAt: number;
  /** 오늘의 판이었으면 그날 (연습 포함, 02 23절) */
  daily?: number;
}

/** 새 기록을 맨 앞에. 오래된 것은 버림. 같은 때의 기록이 있으면 1ms 뒤로 밀어 겹치지 않게 함 */
export function addHistory(
  list: readonly HistoryEntry[],
  summary: RunSummary & { daily?: number },
  now: number,
): HistoryEntry[] {
  const endedAt = Math.max(now, (list[0]?.endedAt ?? 0) + 1);
  return [{ ...summary, endedAt }, ...list].slice(0, constants.RUN_HISTORY_MAX);
}

/** 가져온 기록을 합침. 끝난 때가 같으면 같은 판 (02 22절) */
export function mergeHistory(
  mine: readonly HistoryEntry[],
  theirs: readonly HistoryEntry[],
): HistoryEntry[] {
  const have = new Set(mine.map((e) => e.endedAt));
  return [...mine, ...theirs.filter((e) => !have.has(e.endedAt))]
    .sort((a, b) => b.endedAt - a.endedAt)
    .slice(0, constants.RUN_HISTORY_MAX);
}

function known(find: () => unknown): boolean {
  try {
    find();
    return true;
  } catch {
    return false;
  }
}

function parseEntry(raw: unknown): HistoryEntry | null {
  const e = raw as Partial<HistoryEntry> | null;
  if (!e || typeof e !== 'object') return null;
  const numbers = [e.endedAt, e.seed, e.act, e.nodes, e.hp, e.maxHp, e.bits, e.hazard];
  if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  if (!Number.isSafeInteger(e.seed)) return null; // 다시 하기에 쓸 수 없는 시드
  if (typeof e.won !== 'boolean' || !Array.isArray(e.deck) || !Array.isArray(e.chips)) return null;
  if (!known(() => getTamer(e.tamerId as TamerId))) return null;
  if (e.daily !== undefined && !(Number.isSafeInteger(e.daily) && e.daily >= 0)) return null;
  // 지금 데이터에 없는 카드·칩·변이·조우만 빼고 나머지는 보여 줌
  return {
    ...(e as HistoryEntry),
    deck: e.deck.filter((c) => known(() => getCard(c.defId))),
    chips: e.chips.filter((id) => known(() => getChip(id))),
    mutation: e.mutation && known(() => getMutation(e.mutation!)) ? e.mutation : null,
    encounterId: e.encounterId && known(() => getEncounter(e.encounterId!)) ? e.encounterId : null,
  };
}

/** 저장된 판 기록. 깨진 기록은 그것만 버림 */
export function parseHistory(raw: unknown): HistoryEntry[] {
  if (typeof raw !== 'string') return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    renameSavedIds(value);
    return value
      .flatMap((v) => parseEntry(v) ?? [])
      .sort((a, b) => b.endedAt - a.endedAt)
      .slice(0, constants.RUN_HISTORY_MAX);
  } catch {
    return [];
  }
}
