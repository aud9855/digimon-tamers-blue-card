// 전투 목표 (02 19절): 2막부터 일반 전투마다 하나. 턴 수는 [1막, 2막, 3막] (1막에는 안 나와 0)
import type { GoalDef } from '../core/types';

export const goals = [
  { id: 'swift', name: '속전속결', maxTurns: [0, 3, 2] },
  { id: 'unhurt', name: '상처 없이', noHpLoss: true },
  { id: 'finisher', name: '필살기 마무리', signatureFinish: true },
] satisfies GoalDef[];
