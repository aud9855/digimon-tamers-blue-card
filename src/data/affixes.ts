// 기세 (02 17.1, 17.5). 주머니 뽑기가 배열 순서를 따르므로 새 기세는 끝에 더함.
// 수치는 [1막, 2막, 3막]. 바로 적힌 것은 강적·보스용, normal은 일반 전투용(1막에는 안 나와 0)
import type { AffixDef } from '../core/types';

export const affixes = [
  { id: 'fury', name: '분노', strength: [1, 3, 4], normal: { strength: [0, 1, 2] } },
  { id: 'giant', name: '거대', maxHpPct: [10, 25, 35], normal: { maxHpPct: [0, 20, 30] } },
  {
    id: 'ironwall',
    name: '철벽',
    afterMoveShield: [2, 6, 10],
    normal: { afterMoveShield: [0, 5, 8] },
  },
  { id: 'regen', name: '재생', afterMoveHeal: [2, 5, 7], normal: { afterMoveHeal: [0, 4, 6] } },
  {
    id: 'hex',
    name: '저주',
    addCards: { cardId: 'bug_data', count: [1, 2, 3] },
    normal: { addCards: { cardId: 'bug_data', count: [0, 1, 2] } },
  },
  {
    id: 'oppress',
    name: '위압',
    playerStatus: { status: 'weak', amount: [1, 2, 3] },
    normal: { playerStatus: { status: 'weak', amount: [0, 1, 2] } },
  },
] satisfies AffixDef[];
