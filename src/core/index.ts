// core가 밖에 내보내는 것 (03 5절)
export { cloneState } from './clone';
export { createInitialState, SAVE_VERSION } from './state';
/** 줄기마다의 처음 난수 상태 (옛 저장에 새 줄기를 채울 때) */
export { initialRngState } from './rng';
export {
  applyRunResult,
  createProfile,
  defaultUnlocks,
  fullUnlocks,
  PROFILE_VERSION,
  recordCodex,
  tamerUnlockWins,
  totalWins,
} from './meta';
export { achievementProgress, backfillAchievements, recordAchievements } from './achievements';
export { summarizeRun } from './history';
export { mergeProfiles } from './transfer';
export { dailyRun } from './daily';
export { chooseCosmetic, chosenCosmetic, isCosmeticOpen } from './cosmetics';
/** 지금 형태 (폭주 중이면 폭주 형태)와 매트릭스 여부: 화면 표시용 */
export { currentForm, formPower, isMatrix } from './helpers';
export { applyAction, getLegalActions, IllegalActionError } from './engine';
/** 휴식의 회복 비율 (해저드 반영) */
export { restHealPct } from './run/rest';
/** 상점에서 지금 카드를 지우는 값 (지운 횟수·해저드·변이 반영) */
export { removalPrice } from './run/shop';
export { totalNodesVisited } from './run/act';
export {
  describeAchievement,
  describeAffix,
  describeGoal,
  describeCard,
  describeChip,
  describeEventChoice,
  describeEnemyMove,
  describeIntent,
  describeIntentDetail,
  describeMatchup,
  describeStatuses,
  describeMutation,
  describePassive,
  describeGauge,
  describeHazard,
  describeHazardRule,
  describeTamer,
  previewCardCost,
  previewEvolveCost,
  previewOverdraw,
  describeEnding,
} from './describe';
export type { DescribeContext, GaugeView, IntentDetail, IntentView, StatusView } from './describe';
export { previewAttack, previewIncoming } from './preview';
export type { AttackPreview, IncomingPreview } from './preview';
export type * from './types';
