// 전투 목표 (02 19절). 턴 수와 비트는 데이터에서 읽습니다.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startBattle } from '../../src/core/battle/start';
import { describeGoal } from '../../src/core/describe';
import type { BattleState, GameState } from '../../src/core/types';
import { constants, getGoal, getGoals, overrideRegistry } from '../../src/data/index';
import { parseSavedGame } from '../../src/ui/save';
import {
  act,
  battleOf,
  eventsOf,
  makeBattle,
  play,
  startedRun,
  type BattleOptions,
} from '../helpers/battle';
import { baseFixtures } from '../helpers/fixtures';

let restore: () => void;
beforeEach(() => {
  restore = overrideRegistry(baseFixtures);
});
afterEach(() => restore());

const GOAL_ACT = constants.GOAL_FROM_ACT;

function start(actNo: number, kind: BattleState['kind'] = 'normal', seed = 1): GameState {
  const state = makeBattle({ deck: Array.from({ length: 10 }, () => 'guard'), act: actNo, seed });
  state.battle = null;
  state.phase = 'map';
  startBattle(state, [], 'test_dummy_one', kind);
  return state;
}

/** 타격 한 번이면 이기는 전투 */
const almostWon = (id: string, opts: BattleOptions = {}) =>
  makeBattle({
    act: GOAL_ACT,
    hand: ['strike'],
    enemyOverrides: [{ hp: 1 }],
    goal: { id, failed: false },
    ...opts,
  });

describe('전투 목표 고르기 (02 19.1)', () => {
  it('정한 막부터 일반 전투에만 붙음', () => {
    expect(battleOf(start(GOAL_ACT - 1)).goal).toBeUndefined();
    expect(battleOf(start(GOAL_ACT, 'elite')).goal).toBeUndefined();
    expect(battleOf(start(GOAL_ACT, 'boss')).goal).toBeUndefined();
    expect(battleOf(start(GOAL_ACT)).goal?.failed).toBe(false);
  });

  it('시드에 따라 모든 목표가 나오고, 다른 난수 줄기는 쓰지 않음', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const withGoal = start(GOAL_ACT, 'normal', seed);
      seen.add(battleOf(withGoal).goal?.id ?? '');
      const elite = start(GOAL_ACT, 'elite', seed);
      expect(withGoal.rng).toEqual({ ...elite.rng, goal: withGoal.rng.goal });
    }
    expect([...seen].sort()).toEqual(
      getGoals()
        .map((g) => g.id)
        .sort(),
    );
  });

  it('목표마다 조건이 하나이고 설명이 있음', () => {
    for (const g of getGoals()) {
      expect([g.maxTurns, g.noHpLoss, g.signatureFinish].filter(Boolean)).toHaveLength(1);
      expect(describeGoal(g.id, GOAL_ACT)).not.toBe('');
    }
  });
});

describe('전투 목표의 결과 (02 19.1, 19.2)', () => {
  it('달성하면 전투 보상보다 먼저 비트를 받음', () => {
    const { state, events } = play(almostWon('unhurt'), 'strike', 0);
    expect(eventsOf(events, 'goalEnded')).toEqual([
      { type: 'goalEnded', goalId: 'unhurt', achieved: true, bits: constants.GOAL_BITS },
    ]);
    const bits = eventsOf(events, 'bitsChanged').map((e) => e.bits);
    expect(bits[0]).toBe(constants.GOAL_BITS);
    expect(bits).toHaveLength(2);
    expect(state.run?.bits).toBe(bits[1]);
  });

  it('놓쳤으면 추가 비트가 없음', () => {
    const s = almostWon('unhurt', { goal: { id: 'unhurt', failed: true } });
    const { events } = play(s, 'strike', 0);
    expect(eventsOf(events, 'goalEnded')[0]).toMatchObject({ achieved: false, bits: 0 });
    expect(eventsOf(events, 'bitsChanged')).toHaveLength(1);
  });

  it('목표가 없는 전투는 전과 같음', () => {
    const s = makeBattle({ hand: ['strike'], enemyOverrides: [{ hp: 1 }] });
    expect(eventsOf(play(s, 'strike', 0).events, 'goalEnded')).toHaveLength(0);
  });

  it('속전속결: 정한 턴까지는 되고, 그다음 턴이 시작되면 놓침', () => {
    const limit = getGoal('swift').maxTurns![GOAL_ACT - 1]!;
    const goal = { id: 'swift', failed: false };
    const inTime = act(makeBattle({ act: GOAL_ACT, turn: limit - 1, goal }), { type: 'endTurn' });
    expect(battleOf(inTime.state).goal?.failed).toBe(false);
    const late = act(inTime.state, { type: 'endTurn' });
    expect(battleOf(late.state).goal?.failed).toBe(true);
    expect(eventsOf(late.events, 'goalFailed')).toHaveLength(1);
  });

  it('상처 없이: 스스로 잃은 HP도 놓침, 실드로 막은 것은 괜찮음', () => {
    const goal = { id: 'unhurt', failed: false };
    // 디지털 해저드: 쓰면 HP를 잃음
    const hurt = play(
      makeBattle({ act: GOAL_ACT, hand: ['digital_hazard'], goal }),
      'digital_hazard',
      0,
    );
    expect(eventsOf(hurt.events, 'hpLost').length).toBeGreaterThan(0);
    expect(battleOf(hurt.state).goal?.failed).toBe(true);

    const hitter = { act: GOAL_ACT, enemies: ['goblimon'], goal };
    const open = act(makeBattle(hitter), { type: 'endTurn' });
    expect(eventsOf(open.events, 'damage').some((e) => e.hpLost > 0)).toBe(true);
    expect(battleOf(open.state).goal?.failed).toBe(true);
    const blocked = act(makeBattle({ ...hitter, shield: 99 }), { type: 'endTurn' });
    expect(battleOf(blocked.state).goal?.failed).toBe(false);
  });

  it('필살기 마무리: 필살기로 이겨야 달성, 앞서 낸 필살기는 세지 않음', () => {
    const won = (hp: number, ids: string[]) => {
      let r = {
        state: almostWon('finisher', {
          stage: 'champion',
          memory: 9,
          hand: ['exhaust_flame', 'strike'],
          enemyOverrides: [{ hp }],
        }),
        events: [] as ReturnType<typeof play>['events'],
      };
      for (const id of ids) r = play(r.state, id, 0);
      return eventsOf(r.events, 'goalEnded')[0]?.achieved;
    };
    expect(won(1, ['exhaust_flame'])).toBe(true);
    expect(won(1, ['strike'])).toBe(false);
    // 필살기로 다 못 깎고 타격으로 끝냄
    const s = almostWon('finisher', {
      stage: 'champion',
      memory: 9,
      hand: ['exhaust_flame', 'strike'],
      enemyOverrides: [{ hp: 500 }],
    });
    const after = play(s, 'exhaust_flame', 0).state;
    battleOf(after).enemies[0]!.hp = 1;
    expect(eventsOf(play(after, 'strike', 0).events, 'goalEnded')[0]?.achieved).toBe(false);
  });
});

describe('저장', () => {
  it('옛 저장에 goal 줄기가 없으면 시드에서 채움', () => {
    const state = startedRun(4, 'henry');
    const old = JSON.parse(JSON.stringify(state)) as { rng: Record<string, unknown> };
    delete old.rng.goal;
    expect(parseSavedGame(JSON.stringify(old))?.rng.goal).toBe(state.rng.goal);
  });
});
