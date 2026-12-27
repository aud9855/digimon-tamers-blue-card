// 02 20절 업적: 조건, 옛 기록 인정, 상태를 바꾸지 않음
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  achievementProgress,
  backfillAchievements,
  createInitialState,
  createProfile,
  describeAchievement,
  fullUnlocks,
  applyAction,
  recordAchievements,
  type GameEvent,
  type GameState,
  type Profile,
  type TamerId,
} from '../../src/core/index';
import {
  getAchievements,
  getAllEncounters,
  getEnemies,
  getForm,
  getForms,
  getTamer,
  getTamers,
  overrideRegistry,
} from '../../src/data/index';
import { act, battleOf, makeBattle } from '../helpers/battle';
import { baseFixtures } from '../helpers/fixtures';

// 시험용 적은 전투가 필요한 테스트에서만 (수집 테스트는 진짜 도감으로)
function useFixtures() {
  let restore = () => {};
  beforeAll(() => {
    restore = overrideRegistry(baseFixtures);
  });
  afterAll(() => restore());
}

function battleFor(tamerId: TamerId): GameState {
  return makeBattle({ tamerId });
}

/** 이 일만 일어났을 때 새로 달성한 업적 */
function earned(before: GameState, events: GameEvent[], after = before, profile = createProfile()) {
  return recordAchievements(profile, before, after, events).achievements;
}

const hit = (amount: number, target = 0): GameEvent => ({
  type: 'damage',
  source: 'player',
  target,
  amount,
  blocked: 0,
  tempHpLost: 0,
  hpLost: amount,
  attrMult: 1,
});

function finished(tamerId: TamerId, won: boolean, hazard = 0): GameState {
  const s = applyAction(createInitialState(1, fullUnlocks()), {
    type: 'startRun',
    tamerId,
    ...(hazard > 0 ? { hazard } : {}),
  }).state;
  return { ...s, phase: won ? 'runWon' : 'runLost', pending: null };
}

describe('업적 데이터', () => {
  it('26개, id가 겹치지 않고 모두 설명이 있음', () => {
    const ids = getAchievements().map((a) => a.id);
    expect(ids).toHaveLength(26);
    expect(new Set(ids).size).toBe(26);
    for (const id of ids) expect(describeAchievement(id).length).toBeGreaterThan(5);
  });

  it('테이머마다 승리와 패시브 업적이 하나씩', () => {
    for (const t of getTamers()) {
      const kinds = getAchievements().filter(
        (a) => 'tamerId' in a.condition && a.condition.tamerId === t.id,
      );
      expect(kinds.map((a) => a.id)).toEqual([`win_${t.id}`, `mastery_${t.id}`]);
    }
  });

  it('도감의 모든 적은 조우에 나오고, 모든 형태는 테이머 계열이라 수집을 끝낼 수 있음', () => {
    const met = new Set(getAllEncounters().flatMap((e) => e.enemies));
    expect(getEnemies().filter((e) => !met.has(e.id))).toEqual([]);
    const lines = new Set(getTamers().map((t) => t.line));
    expect(getForms().filter((f) => !lines.has(f.line))).toEqual([]);
  });
});

describe('패시브 업적 (02 20.2)', () => {
  useFixtures();

  it('오유민: 열기 15', () => {
    const s = battleFor('takato');
    expect(earned(s, [{ type: 'gaugeChanged', gauge: 14 }])).toEqual([]);
    expect(earned(s, [{ type: 'gaugeChanged', gauge: 15 }])).toEqual(['mastery_takato']);
  });

  it('게이지가 있어도 다른 테이머면 아님', () => {
    expect(earned(battleFor('ryo'), [{ type: 'gaugeChanged', gauge: 15 }])).toEqual([]);
  });

  it('은세나: 연계 10장', () => {
    const s = battleFor('rika');
    const chain = (length: number): GameEvent => ({
      type: 'chainChanged',
      chain: { length, attack: true },
    });
    expect(earned(s, [chain(9)])).toEqual([]);
    expect(earned(s, [chain(10)])).toEqual(['mastery_rika']);
  });

  it('곽소룡: 행동이 끝났을 때 실드 60', () => {
    const before = battleFor('henry');
    const after = structuredClone(before);
    battleOf(after).shield = 59;
    expect(earned(before, [], after)).toEqual([]);
    battleOf(after).shield = 60;
    expect(earned(before, [], after)).toEqual(['mastery_henry']);
  });

  it('다영·진: 약점인 적에게 한 번에 55. 같은 행동에서 먼저 건 약화도 셈', () => {
    const s = battleFor('ai_mako');
    const weaken: GameEvent = { type: 'statusApplied', target: 0, status: 'weak', amount: 1 };
    expect(earned(s, [hit(55)])).toEqual([]);
    expect(earned(s, [hit(55), weaken])).toEqual([]);
    expect(earned(s, [weaken, hit(54)])).toEqual([]);
    expect(earned(s, [weaken, hit(55, 1)])).toEqual([]);
    expect(earned(s, [weaken, hit(55)])).toEqual(['mastery_ai_mako']);
    battleOf(s).enemies[0]!.statuses.vulnerable = 1;
    expect(earned(s, [hit(55)])).toEqual(['mastery_ai_mako']);
    expect(earned(s, [{ type: 'turnEnded', turn: 1, memory: 0 }, hit(55)])).toEqual([]);
  });

  it('이재익: 빚 3일 때 한 번에 65. 이 카드로 당겨쓴 것도, 지난 턴의 빚도 셈', () => {
    const s = battleFor('ryo');
    battleOf(s).memory = 0;
    expect(earned(s, [hit(65)])).toEqual([]);
    expect(earned(s, [{ type: 'memoryChanged', memory: -2 }, hit(65)])).toEqual([]);
    expect(earned(s, [{ type: 'memoryChanged', memory: -3 }, hit(64)])).toEqual([]);
    expect(earned(s, [{ type: 'memoryChanged', memory: -3 }, hit(65)])).toEqual(['mastery_ryo']);
    battleOf(s).gauge = 3;
    expect(earned(s, [hit(65)])).toEqual(['mastery_ryo']);
  });

  it('황주연: 한 전투에서 수호 5번. 새 전투면 처음부터 셈', () => {
    const s = battleFor('jeri');
    const guard: GameEvent = {
      type: 'passiveTriggered',
      formId: getForm(getTamer('jeri').line, 'rookie').id,
    };
    let p: Profile = createProfile();
    for (let i = 0; i < 4; i++) p = recordAchievements(p, s, s, [guard]);
    expect(p.achievements).toEqual([]);
    const next = recordAchievements(p, s, s, [{ type: 'battleStarted', encounterId: 'x' }, guard]);
    expect(next.battleGuards).toBe(1);
    expect(recordAchievements(p, s, s, [guard]).achievements).toEqual(['mastery_jeri']);
  });

  it('실제 카드로: 공격 카드가 열기를 올려 달성', () => {
    const s = makeBattle({ hand: ['strike'] });
    battleOf(s).gauge = 14;
    const before = structuredClone(s);
    const r = act(s, { type: 'playCard', cardUid: battleOf(s).hand[0]!.uid, targetIndex: 0 });
    expect(earned(before, r.events, r.state)).toEqual(['mastery_takato']);
  });
});

describe('승리·난이도·수집 업적', () => {
  it('해저드 5로 이기면 3과 5, 10으로 이기면 셋 다. 지면 없음', () => {
    const at = (hazard: number, won = true) => {
      const s = finished('takato', won, hazard);
      return earned(s, [], s).filter((id) => id.startsWith('hazard_'));
    };
    expect(at(2)).toEqual([]);
    expect(at(5)).toEqual(['hazard_3', 'hazard_5']);
    expect(at(10)).toEqual(['hazard_3', 'hazard_5', 'hazard_10']);
    expect(at(10, false)).toEqual([]);
  });

  it('옛 기록 인정: 승리, 열린 해저드, 도감. 해저드 10은 알 수 없어 뺌', () => {
    const p = createProfile();
    p.runs.rika = { played: 3, won: 1 };
    p.runs.henry = { played: 3, won: 0 };
    p.unlocks.hazard = 10;
    p.codex.enemies = getEnemies().map((e) => e.id);
    expect(backfillAchievements(p).achievements).toEqual([
      'win_rika',
      'hazard_3',
      'hazard_5',
      'codex_enemies',
    ]);
  });

  it('열린 단계가 3이면 아직 3단계로 이긴 것이 아님', () => {
    const p = createProfile();
    p.unlocks.hazard = 3;
    expect(backfillAchievements(p).achievements).toEqual([]);
    p.unlocks.hazard = 4;
    expect(backfillAchievements(p).achievements).toEqual(['hazard_3']);
  });

  it('수집은 모은 수를 알려 줌', () => {
    const p = createProfile();
    p.codex.forms = [getForms()[0]!.id, '옛_형태'];
    expect(achievementProgress(p, 'codex_forms')).toEqual({ now: 1, goal: getForms().length });
    expect(achievementProgress(p, 'win_rika')).toBeNull();
  });
});

describe('업적 기록', () => {
  useFixtures();

  it('바뀐 것이 없으면 같은 프로필, 이미 달성한 것은 다시 적지 않음', () => {
    const s = battleFor('takato');
    const p = createProfile();
    expect(recordAchievements(p, s, s, [])).toBe(p);
    const heat: GameEvent[] = [{ type: 'gaugeChanged', gauge: 20 }];
    const once = recordAchievements(p, s, s, heat);
    expect(recordAchievements(once, s, s, heat)).toBe(once);
    expect(p.achievements).toEqual([]);
  });
});

describe('전투 솜씨 업적 (02 20.2)', () => {
  useFixtures();

  const started: GameEvent = { type: 'battleStarted', encounterId: 'x' };
  const won = (kind: 'normal' | 'elite' | 'boss', turns = 9): GameEvent => ({
    type: 'battleEnded',
    won: true,
    kind,
    encounterId: 'x',
    turns,
    hpBefore: 50,
    hpAfter: 50,
    evolveCount: 0,
  });
  const inAct = (n: number) => {
    const s = battleFor('takato');
    s.run!.act = n;
    return s;
  };

  it('보스를 4턴 안에: 5턴이거나 강적이면 아님', () => {
    const s = inAct(1);
    expect(earned(s, [won('boss', 5)])).toEqual([]);
    expect(earned(s, [won('elite', 2)])).toEqual([]);
    expect(earned(s, [won('boss', 4)])).toEqual(['swift_boss']);
  });

  it('3막 강적·보스를 HP를 잃지 않고: 다른 막, 맞은 것, 스스로 잃은 HP는 아님', () => {
    const s = inAct(3);
    expect(earned(s, [started, won('elite')])).toEqual(['unhurt_elite']);
    expect(earned(s, [started, won('boss')])).toEqual(['unhurt_boss']);
    expect(earned(inAct(2), [started, won('elite')])).toEqual([]);
    expect(earned(s, [started, { type: 'hpLost', amount: 1 }, won('elite')])).toEqual([]);
    const struck: GameEvent = {
      ...(hit(5) as Extract<GameEvent, { type: 'damage' }>),
      source: 0,
      target: 'player',
    };
    expect(earned(s, [started, struck, won('elite')])).toEqual([]);
    expect(earned(s, [started, { ...struck, hpLost: 0, blocked: 5 }, won('elite')])).toEqual([
      'unhurt_elite',
    ]);
  });

  it('3막 보스 무피해: 곽소룡만 6턴 안에 이겨야 함', () => {
    const henry = battleFor('henry');
    henry.run!.act = 3;
    expect(earned(henry, [started, won('boss', 7)])).toEqual([]);
    expect(earned(henry, [started, won('boss', 6)])).toEqual(['unhurt_boss']);
    // 강적에는 턴 제한이 없고, 다른 테이머는 보스도 제한이 없음
    expect(earned(henry, [started, won('elite', 20)])).toEqual(['unhurt_elite']);
    expect(earned(inAct(3), [started, won('boss', 20)])).toEqual(['unhurt_boss']);
    expect(describeAchievement('unhurt_boss')).toBe(
      '3막 보스를 HP를 잃지 않고 이기기 (곽소룡: 6턴 안에)',
    );
  });

  it('HP를 잃은 것은 다음 행동까지 기억하고, 처음부터 보지 못한 전투는 주지 않음', () => {
    const s = inAct(3);
    let p = recordAchievements(createProfile(), s, s, [started]);
    p = recordAchievements(p, s, s, [{ type: 'hpLost', amount: 1 }]);
    expect(recordAchievements(p, s, s, [won('elite')]).achievements).toEqual([]);
    expect(earned(s, [won('elite')])).toEqual([]);
  });

  it('한 턴에 적 셋: 여러 카드로 나눠도 되고, 턴이 바뀌면 처음부터', () => {
    const s = inAct(1);
    const died: GameEvent = { type: 'enemyDied', enemyIndex: 0 };
    const two = recordAchievements(createProfile(), s, s, [died, died]);
    expect(two.achievements).toEqual([]);
    expect(recordAchievements(two, s, s, [died]).achievements).toEqual(['triple_kill']);
    expect(
      recordAchievements(two, s, s, [{ type: 'turnStarted', turn: 2 }, died]).achievements,
    ).toEqual([]);
  });

  it('전투 목표 5번: 처음부터 본 판에서만', () => {
    const s = inAct(2);
    const goal = (achieved: boolean): GameEvent => ({
      type: 'goalEnded',
      goalId: 'swift',
      achieved,
      bits: 0,
    });
    const title = createInitialState(1);
    let p = recordAchievements(createProfile(), title, s, []);
    for (let i = 0; i < 4; i++) p = recordAchievements(p, s, s, [goal(true)]);
    expect(recordAchievements(p, s, s, [goal(false)]).achievements).toEqual([]);
    expect(recordAchievements(p, s, s, [goal(true)]).achievements).toEqual(['goal_hunter']);
    // 새 판이면 처음부터
    expect(recordAchievements(p, title, s, []).tracking.run?.goals).toBe(0);
    let old = createProfile();
    for (let i = 0; i < 6; i++) old = recordAchievements(old, s, s, [goal(true)]);
    expect(old.achievements).toEqual([]);
  });
});

describe('특별한 판 업적 (02 20.2)', () => {
  const log = { goals: 0, elites: 0, shops: 0, shopSpent: false };
  /** 이 셈을 가진 판을 이겼을 때 (덱은 20장으로) */
  function wonWith(run: Profile['tracking']['run'], change?: (s: GameState) => void) {
    const s = finished('takato', true);
    while (s.run!.deck.length < 20)
      s.run!.deck.push({ ...s.run!.deck[0]!, uid: 1000 + s.run!.deck.length });
    change?.(s);
    const p = createProfile();
    p.tracking.run = run;
    return recordAchievements(p, s, s, []).achievements;
  }

  it('덱 13장 이하', () => {
    expect(wonWith(log)).toEqual([]);
    expect(wonWith(log, (s) => s.run!.deck.splice(14))).toEqual([]);
    expect(wonWith(log, (s) => s.run!.deck.splice(13))).toEqual(['small_deck']);
  });

  it('상점에 들르고 쓰지 않음. 안 들렀거나 셈이 없던 판은 아님', () => {
    expect(wonWith({ ...log, shops: 1 })).toEqual(['shop_no_spend']);
    expect(wonWith({ ...log, shops: 1, shopSpent: true })).toEqual([]);
    expect(wonWith(null)).toEqual([]);
  });

  it('강적 4번, 변이', () => {
    expect(wonWith({ ...log, elites: 3 })).toEqual([]);
    expect(wonWith({ ...log, elites: 4 })).toEqual(['elite_hunter']);
    expect(wonWith(log, (s) => (s.run!.mutation = 'weak_wilds'))).toEqual(['mutant_win']);
  });

  it('지면 아무것도 없음', () => {
    const s = finished('takato', false);
    s.run!.mutation = 'weak_wilds';
    const p = createProfile();
    p.tracking.run = { ...log, elites: 9, shops: 1 };
    expect(recordAchievements(p, s, s, []).achievements).toEqual([]);
  });

  it('상점: 들어가면 세고, 상점 안에서 비트가 줄면 쓴 것', () => {
    const map = { ...finished('takato', true), phase: 'map' as const };
    const shop = { ...structuredClone(map), phase: 'shop' as const };
    const bought = structuredClone(shop);
    shop.run!.bits = 100;
    bought.run!.bits = 40;
    let p = createProfile();
    p.tracking.run = log;
    p = recordAchievements(p, map, shop, []);
    expect(p.tracking.run).toEqual({ ...log, shops: 1 });
    p = recordAchievements(p, shop, bought, []);
    expect(p.tracking.run).toEqual({ ...log, shops: 1, shopSpent: true });
  });
});
