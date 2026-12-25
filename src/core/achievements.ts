// 업적 (02 20절): 프로필과 방금 일어난 일을 보고 달성을 적음. 게임 상태는 읽기만 하는 순수 함수
import { getAchievements, getAchievement, getEnemies, getFormById, getForms } from '../data/index';
import { isWeakened } from './passive';
import type { AchievementCondition, GameEvent, GameState, Profile } from './types';

/** 수집 업적의 모은 수. 다른 업적이면 null */
export function achievementProgress(
  profile: Profile,
  id: string,
): { now: number; goal: number } | null {
  const { condition } = getAchievement(id);
  return condition.kind === 'codex' ? codexProgress(profile, condition.list) : null;
}

function codexProgress(profile: Profile, list: 'forms' | 'enemies'): { now: number; goal: number } {
  const all = list === 'forms' ? getForms() : getEnemies();
  const seen = new Set(profile.codex[list]);
  return { now: all.filter((x) => seen.has(x.id)).length, goal: all.length };
}

/** 프로필의 기록만으로 달성인지 (승리·난이도·수집) */
function metByRecords(profile: Profile, c: AchievementCondition): boolean {
  switch (c.kind) {
    case 'win':
      return (profile.runs[c.tamerId]?.won ?? 0) > 0;
    case 'hazard':
      // 해저드 N으로 이기면 N+1이 열리므로 (02 13.6). 최고 단계는 여기서 알 수 없음
      return profile.unlocks.hazard > c.level;
    case 'codex': {
      const { now, goal } = codexProgress(profile, c.list);
      return now >= goal;
    }
    default:
      return false;
  }
}

/** 내 턴에 준 hit 가운데 조건에 맞는 가장 큰 피해. 턴 끝 처리와 다음 턴 시작은 세지 않음 */
function biggestHit(
  before: GameState,
  events: readonly GameEvent[],
  counts: (hit: { target: number; weakened: ReadonlySet<number>; debt: number }) => boolean,
): number {
  const battle = before.battle;
  if (!battle) return 0;
  const weakened = new Set(battle.enemies.flatMap((e, i) => (isWeakened(e) ? [i] : [])));
  let memory = battle.memory;
  let best = 0;
  for (const e of events) {
    if (e.type === 'turnEnded') break;
    if (e.type === 'memoryChanged') memory = e.memory;
    if (
      e.type === 'statusApplied' &&
      typeof e.target === 'number' &&
      (e.status === 'weak' || e.status === 'vulnerable') &&
      e.amount > 0
    ) {
      weakened.add(e.target);
    }
    if (e.type !== 'damage' || e.source !== 'player' || typeof e.target !== 'number') continue;
    const debt = Math.max(0, -memory, battle.gauge ?? 0);
    if (counts({ target: e.target, weakened, debt })) best = Math.max(best, e.amount);
  }
  return best;
}

/** 방금 일어난 일로 달성인지 */
function metByEvents(
  profile: Profile,
  c: AchievementCondition,
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
): boolean {
  const run = after.run;
  if (!run) return false;
  if (c.kind === 'hazard') return after.phase === 'runWon' && run.hazard >= c.level;
  if (c.kind === 'win' || c.kind === 'codex' || c.tamerId !== run.tamerId) return false;
  switch (c.kind) {
    case 'heat':
      return events.some((e) => e.type === 'gaugeChanged' && e.gauge >= c.value);
    case 'chain':
      return events.some((e) => e.type === 'chainChanged' && e.chain.length >= c.value);
    case 'shield':
      return after.phase === 'battle' && (after.battle?.shield ?? 0) >= c.value;
    case 'weakHit':
      return biggestHit(before, events, (h) => h.weakened.has(h.target)) >= c.value;
    case 'debtHit':
      return biggestHit(before, events, (h) => h.debt >= c.debt) >= c.value;
    case 'guards':
      return profile.battleGuards >= c.value;
  }
}

/** 이번 전투에서 수호와 단련이 발동한 횟수 */
function countGuards(count: number, events: readonly GameEvent[]): number {
  for (const e of events) {
    if (e.type === 'battleStarted') count = 0;
    if (e.type === 'passiveTriggered' && getFormById(e.formId).passive?.guard) count += 1;
  }
  return count;
}

function grant(profile: Profile, met: (c: AchievementCondition) => boolean): Profile {
  const added = getAchievements()
    .filter((a) => !profile.achievements.includes(a.id) && met(a.condition))
    .map((a) => a.id);
  return added.length === 0
    ? profile
    : { ...profile, achievements: [...profile.achievements, ...added] };
}

/** 업적이 생기기 전의 기록으로 인정되는 것 (프로필을 불러올 때) */
export function backfillAchievements(profile: Profile): Profile {
  return grant(profile, (c) => metByRecords(profile, c));
}

/**
 * 행동 하나의 결과로 새로 달성한 업적을 적음. 바뀐 것이 없으면 같은 프로필을 돌려줌.
 * profile은 이 행동의 도감·판 결과까지 반영한 것 (recordCodex, applyRunResult 뒤)
 */
export function recordAchievements(
  profile: Profile,
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
): Profile {
  const battleGuards = countGuards(profile.battleGuards, events);
  const counted = battleGuards === profile.battleGuards ? profile : { ...profile, battleGuards };
  return grant(
    counted,
    (c) => metByRecords(counted, c) || metByEvents(counted, c, before, after, events),
  );
}
