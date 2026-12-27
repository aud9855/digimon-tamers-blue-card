// 오늘의 판의 기록 (02 23절): 날짜 세기, 그날의 첫 기록, 이어서 한 날, 저장 형식
import type { RunSummary, TamerId } from '../core/index';
import { constants, getTamer } from '../data/index';

export interface DailyResult {
  /** 1970-01-01부터 센 날 수 (기기 시계의 날짜) */
  day: number;
  tamerId: TamerId;
  won: boolean;
  act: number;
  nodes: number;
  endedAt: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 기기 시계의 날짜를 날 수로. 시간대와 서머타임에 흔들리지 않게 연·월·일만 씀 */
export function dayOf(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

/** 날 수를 "12월 27일"로 */
export function dayLabel(day: number): string {
  const d = new Date(day * DAY_MS);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

function tidy(results: DailyResult[]): DailyResult[] {
  return results.sort((a, b) => b.day - a.day).slice(0, constants.DAILY_MAX);
}

/** 그날의 첫 기록만 더함. 이미 있으면 받은 목록 그대로 (연습) */
export function addDaily(
  results: DailyResult[],
  day: number,
  { tamerId, won, act, nodes }: RunSummary,
  endedAt: number,
): DailyResult[] {
  if (results.some((r) => r.day === day)) return results;
  return tidy([...results, { day, tamerId, won, act, nodes, endedAt }]);
}

/** 오늘(아직이면 어제)부터 거꾸로 이어진 날 수 */
export function dailyStreak(results: readonly DailyResult[], today: number): number {
  const days = new Set(results.map((r) => r.day));
  const from = days.has(today) ? today : today - 1;
  let n = 0;
  while (days.has(from - n)) n++;
  return n;
}

/** 두 기기의 기록을 합침. 같은 날이면 먼저 끝낸 것 */
export function mergeDaily(
  mine: readonly DailyResult[],
  theirs: readonly DailyResult[],
): DailyResult[] {
  const byDay = new Map(mine.map((r) => [r.day, r]));
  for (const r of theirs) {
    const have = byDay.get(r.day);
    if (!have || r.endedAt < have.endedAt) byDay.set(r.day, r);
  }
  return tidy([...byDay.values()]);
}

function isResult(raw: unknown): raw is DailyResult {
  const r = raw as Partial<DailyResult> | null;
  if (!r || typeof r !== 'object' || typeof r.won !== 'boolean') return false;
  const numbers = [r.day, r.act, r.nodes, r.endedAt];
  if (!numbers.every((n) => Number.isSafeInteger(n) && (n as number) >= 0)) return false;
  try {
    getTamer(r.tamerId as TamerId);
    return true;
  } catch {
    return false;
  }
}

/** 저장되거나 가져온 목록. 깨진 기록만 버리고, 같은 날은 하나만 */
export function parseDaily(raw: unknown): DailyResult[] {
  return Array.isArray(raw) ? mergeDaily([], raw.filter(isResult)) : [];
}
