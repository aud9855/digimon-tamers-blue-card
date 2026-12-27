// 업적 (02 20절): 프로필과 방금 일어난 일을 보고 달성을 적음. 게임 상태는 읽기만 하는 순수 함수
import { getAchievements, getAchievement, getEnemies, getFormById, getForms } from '../data/index';
import { isWeakened } from './passive';
import type { AchievementCondition, GameEvent, GameState, Profile, Tracking } from './types';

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

/** 이긴 전투 하나 */
interface Win {
  kind: 'normal' | 'elite' | 'boss';
  act: number;
  turns: number;
  hurt: boolean | null;
}

/** 이번 행동까지의 셈과, 이번 행동에서 이긴 전투·한 턴에 쓰러뜨린 최대 수 */
interface Tracked {
  tracking: Tracking;
  wins: Win[];
  maxTurnKills: number;
}

function track(
  prev: Tracking,
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
): Tracked {
  let { battleHurt, turnKills } = prev;
  let run = prev.run && { ...prev.run };
  if (before.phase === 'title' && after.phase !== 'title') {
    run = { goals: 0, elites: 0, shops: 0, shopSpent: false };
  }
  if (run && before.phase !== 'shop' && after.phase === 'shop') run.shops += 1;
  if (run && before.phase === 'shop' && (after.run?.bits ?? 0) < (before.run?.bits ?? 0)) {
    run.shopSpent = true;
  }
  const wins: Win[] = [];
  let maxTurnKills = 0;
  for (const e of events) {
    switch (e.type) {
      case 'battleStarted':
        battleHurt = false;
        turnKills = 0;
        break;
      case 'turnStarted':
        turnKills = 0;
        break;
      case 'enemyDied':
        turnKills += 1;
        maxTurnKills = Math.max(maxTurnKills, turnKills);
        break;
      case 'hpLost':
        if (battleHurt === false) battleHurt = true;
        break;
      case 'damage':
        if (battleHurt === false && e.target === 'player' && e.hpLost > 0) battleHurt = true;
        break;
      case 'goalEnded':
        if (run && e.achieved) run.goals += 1;
        break;
      case 'battleEnded':
        if (!e.won) break;
        if (run && e.kind === 'elite') run.elites += 1;
        wins.push({ kind: e.kind, act: before.run?.act ?? 0, turns: e.turns, hurt: battleHurt });
        break;
    }
  }
  return { tracking: { battleHurt, turnKills, run }, wins, maxTurnKills };
}

function sameTracking(a: Tracking, b: Tracking): boolean {
  return (
    a.battleHurt === b.battleHurt &&
    a.turnKills === b.turnKills &&
    a.run?.goals === b.run?.goals &&
    a.run?.elites === b.run?.elites &&
    a.run?.shops === b.run?.shops &&
    a.run?.shopSpent === b.run?.shopSpent
  );
}

/** 전투 솜씨·특별한 판 (02 20.2). 다른 묶음이면 false */
function metByTracking(c: AchievementCondition, after: GameState, t: Tracked): boolean {
  const run = after.run;
  const log = t.tracking.run;
  if (!run) return false;
  switch (c.kind) {
    case 'bossTurns':
      return t.wins.some((w) => w.kind === 'boss' && w.turns <= c.turns);
    case 'unhurt': {
      const limit = c.turnLimit?.tamerId === run.tamerId ? c.turnLimit.turns : Infinity;
      return t.wins.some(
        (w) => w.kind === c.battle && w.act === c.act && w.hurt === false && w.turns <= limit,
      );
    }
    case 'turnKills':
      return t.maxTurnKills >= c.count;
    case 'runGoals':
      return (log?.goals ?? 0) >= c.count;
  }
  if (after.phase !== 'runWon') return false;
  switch (c.kind) {
    case 'smallDeck':
      return run.deck.length <= c.max;
    case 'shopNoSpend':
      return !!log && log.shops > 0 && !log.shopSpent;
    case 'runElites':
      return (log?.elites ?? 0) >= c.count;
    case 'mutantWin':
      return run.mutation !== null;
    default:
      return false;
  }
}

/** 방금 일어난 일로 달성인지 (패시브 달인, 난이도) */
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
  if (!('tamerId' in c) || c.kind === 'win' || c.tamerId !== run.tamerId) return false;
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
  const tracked = track(profile.tracking, before, after, events);
  const same =
    battleGuards === profile.battleGuards && sameTracking(profile.tracking, tracked.tracking);
  const counted = same ? profile : { ...profile, battleGuards, tracking: tracked.tracking };
  return grant(
    counted,
    (c) =>
      metByRecords(counted, c) ||
      metByEvents(counted, c, before, after, events) ||
      metByTracking(c, after, tracked),
  );
}
