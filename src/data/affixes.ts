// 강적·보스의 기세 (02 17.1). 주머니 뽑기가 배열 순서를 따르므로 새 기세는 끝에 더함.
// 수치는 [1막, 2막, 3막]
import type { AffixDef } from '../core/types';

export const affixes = [
  { id: 'fury', name: '분노', strength: [1, 3, 4] },
  { id: 'giant', name: '거대', maxHpPct: [10, 25, 35] },
  { id: 'ironwall', name: '철벽', afterMoveShield: [2, 6, 10] },
  { id: 'regen', name: '재생', afterMoveHeal: [2, 5, 7] },
  { id: 'hex', name: '저주', addCards: { cardId: 'bug_data', count: [1, 2, 3] } },
  { id: 'oppress', name: '위압', playerStatus: { status: 'weak', amount: [1, 2, 3] } },
] satisfies AffixDef[];
