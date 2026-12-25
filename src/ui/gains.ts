// 마지막 행동으로 얻은 것 (보상 화면 표시용). 규칙을 다시 계산하지 않고 이벤트와 행동 전 상태의 값만 읽음
import { currentForm, type GameEvent, type GameState } from '../core/index';
import { getCard, getChip } from '../data/index';

export interface Gains {
  /** 이긴 전투. 전투 뒤가 아니면(이벤트, 판 시작) null */
  battle: { turns: number; hpChange: number; formId: string } | null;
  /** 비트가 바뀐 양과 바뀐 뒤의 값. 바뀌지 않았으면 null */
  bits: { change: number; total: number } | null;
  /** 전투 목표의 결과. 목표가 없던 전투면 null (bits에 들어 있음) */
  goal: { goalId: string; achieved: boolean; bits: number } | null;
  chips: string[];
  /** 덱에 들어온 저주 카드 (폭주의 대가 등) */
  curses: string[];
}

/** 아무것도 없음 (저장에서 이어 할 때 등) */
export const NO_GAINS: Gains = { battle: null, bits: null, goal: null, chips: [], curses: [] };

export function gainsFrom(before: GameState, events: readonly GameEvent[]): Gains {
  const gains: Gains = { battle: null, bits: null, goal: null, chips: [], curses: [] };
  // 이긴 순간의 형태: 행동 전 형태에서 시작해, 이 행동에서 진화했으면 그 형태
  let formId = before.battle ? currentForm(before).id : null;
  let total: number | null = null;
  for (const e of events) {
    switch (e.type) {
      case 'evolved':
        formId = e.formId;
        break;
      case 'battleEnded':
        if (e.won && formId) {
          gains.battle = { turns: e.turns, hpChange: e.hpAfter - e.hpBefore, formId };
        }
        break;
      case 'goalEnded':
        gains.goal = { goalId: e.goalId, achieved: e.achieved, bits: e.bits };
        break;
      case 'bitsChanged':
        total = e.bits;
        break;
      case 'chipGained':
        if (!getChip(e.chipId).hidden) gains.chips.push(e.chipId);
        break;
      case 'cardGained':
        if (getCard(e.defId).type === 'curse') gains.curses.push(e.defId);
        break;
    }
  }
  // 한 행동에 비트를 두 번 얻을 수 있어(강적 보상 + 남은 칩이 없을 때) 행동 전 값과 견줌
  if (total !== null && before.run && total !== before.run.bits) {
    gains.bits = { change: total - before.run.bits, total };
  }
  return gains;
}

/** 부호를 붙인 숫자 (+15, −3) */
export function signed(n: number): string {
  return n < 0 ? `−${-n}` : `+${n}`;
}
