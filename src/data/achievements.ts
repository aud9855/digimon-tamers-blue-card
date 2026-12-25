// 업적 (02 20절): 보상 없이 기록만. 수치는 봇이 노리지 않고 열 판에 한 번쯤 닿는 값
import type { AchievementDef } from '../core/types';

export const achievements = [
  { id: 'win_takato', name: '길몬과 끝까지', condition: { kind: 'win', tamerId: 'takato' } },
  { id: 'win_rika', name: '레나몬과 끝까지', condition: { kind: 'win', tamerId: 'rika' } },
  { id: 'win_henry', name: '테리어몬과 끝까지', condition: { kind: 'win', tamerId: 'henry' } },
  { id: 'win_ai_mako', name: '임프몬과 끝까지', condition: { kind: 'win', tamerId: 'ai_mako' } },
  { id: 'win_ryo', name: '모노드라몬과 끝까지', condition: { kind: 'win', tamerId: 'ryo' } },
  { id: 'win_jeri', name: '레오르몬과 끝까지', condition: { kind: 'win', tamerId: 'jeri' } },
  {
    id: 'mastery_takato',
    name: '식지 않는 열기',
    condition: { kind: 'heat', tamerId: 'takato', value: 15 },
  },
  {
    id: 'mastery_rika',
    name: '끊기지 않는 연계',
    condition: { kind: 'chain', tamerId: 'rika', value: 10 },
  },
  {
    id: 'mastery_henry',
    name: '무너지지 않는 요새',
    condition: { kind: 'shield', tamerId: 'henry', value: 60 },
  },
  {
    id: 'mastery_ai_mako',
    name: '약점 사냥꾼',
    condition: { kind: 'weakHit', tamerId: 'ai_mako', value: 55 },
  },
  {
    id: 'mastery_ryo',
    name: '한계 너머의 한 방',
    condition: { kind: 'debtHit', tamerId: 'ryo', value: 65, debt: 3 },
  },
  {
    id: 'mastery_jeri',
    name: '물러서지 않는 수호',
    condition: { kind: 'guards', tamerId: 'jeri', value: 5 },
  },
  { id: 'hazard_3', name: '해저드 돌파', condition: { kind: 'hazard', level: 3 } },
  { id: 'hazard_5', name: '해저드 정복', condition: { kind: 'hazard', level: 5 } },
  { id: 'hazard_10', name: '해저드의 끝', condition: { kind: 'hazard', level: 10 } },
  { id: 'codex_forms', name: '진화의 모든 길', condition: { kind: 'codex', list: 'forms' } },
  { id: 'codex_enemies', name: '모두 만난 테이머', condition: { kind: 'codex', list: 'enemies' } },
] satisfies AchievementDef[];
