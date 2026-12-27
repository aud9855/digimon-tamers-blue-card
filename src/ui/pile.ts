// 덱·카드 더미 보기에서 보여 줄 목록 만들기 (화면 표시용, 규칙 계산 없음)
import type { CardInstance, CardType, GameState } from '../core/index';
import { getCard } from '../data/index';

/** 볼 수 있는 더미: 판의 덱, 전투의 뽑을·버림·소멸 더미 */
export type PileKind = 'deck' | 'draw' | 'discard' | 'exhaust';

export const PILE_TITLE: Record<PileKind, string> = {
  deck: '내 덱',
  draw: '뽑을 더미',
  discard: '버림 더미',
  exhaust: '소멸 더미',
};

/** 종류 이름. 적은 순서대로 묶어 보여 줌 (Record라 종류가 늘면 여기를 채워야 컴파일됨) */
export const PILE_TYPE_LABEL: Record<CardType, string> = {
  attack: '공격',
  skill: '스킬',
  signature: '필살기',
  companion: '동료',
  curse: '저주',
};

const TYPE_ORDER = Object.keys(PILE_TYPE_LABEL) as CardType[];

/** 같은 카드(같은 id, 같은 강화)를 하나로 센 칸 */
export interface PileEntry {
  defId: string;
  upgraded: boolean;
  count: number;
}

export interface PileGroup {
  type: CardType;
  entries: PileEntry[];
  /** 이 종류의 카드 장수 */
  total: number;
}

/** 그 더미의 카드. 전투 밖에서 전투 더미를 고르면 빈 목록 */
export function pileCards(state: GameState, kind: PileKind): readonly CardInstance[] {
  if (kind === 'deck') return state.run?.deck ?? [];
  const battle = state.battle;
  if (!battle) return [];
  if (kind === 'draw') return battle.drawPile;
  if (kind === 'discard') return battle.discardPile;
  return battle.exhaustPile;
}

/**
 * 종류별로 묶고, 같은 카드는 ×N으로 셈. 칸은 이름순(강화 안 한 것 먼저)이라
 * 배열 순서와 상관없음 — 뽑을 더미의 배열 순서가 곧 뽑을 순서라서 그대로 보이면 안 됨.
 */
export function groupPile(cards: readonly Pick<CardInstance, 'defId' | 'upgraded'>[]): PileGroup[] {
  const counts = new Map<string, PileEntry>();
  for (const card of cards) {
    const key = `${card.defId}|${card.upgraded ? 1 : 0}`;
    const entry = counts.get(key);
    if (entry) entry.count++;
    else counts.set(key, { defId: card.defId, upgraded: card.upgraded, count: 1 });
  }
  const byName = (a: PileEntry, b: PileEntry) =>
    getCard(a.defId).name.localeCompare(getCard(b.defId).name, 'ko') ||
    a.defId.localeCompare(b.defId) ||
    Number(a.upgraded) - Number(b.upgraded);
  const groups: PileGroup[] = [];
  for (const type of TYPE_ORDER) {
    const entries = [...counts.values()].filter((e) => getCard(e.defId).type === type).sort(byName);
    if (entries.length === 0) continue;
    groups.push({ type, entries, total: entries.reduce((sum, e) => sum + e.count, 0) });
  }
  return groups;
}
