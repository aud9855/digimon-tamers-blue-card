// 02 24절: 같은 판에서 본 이벤트는 다음 막에 다시 나오지 않음
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialState,
  describeEventChoice,
  getLegalActions,
  type GameState,
} from '../../src/core/index';
import { enterEvent, eventChoose } from '../../src/core/run/event';
import { generateMap } from '../../src/core/run/map';
import { getEvents } from '../../src/data/index';
import { parseSavedGame } from '../../src/ui/save';

function started(seed: number): GameState {
  let state = applyAction(createInitialState(seed), { type: 'startRun', tamerId: 'henry' }).state;
  while (state.phase !== 'map') state = applyAction(state, getLegalActions(state)[0]!).state;
  return state;
}
const eventIds = (state: GameState, act: number) =>
  generateMap(state, act).nodes.flatMap((n) => (n.eventId ? [n.eventId] : []));
const idsOf = (act: number) =>
  getEvents()
    .filter((e) => e.acts.includes(act))
    .map((e) => e.id);

describe('본 이벤트 빼기 (02 24.1)', () => {
  it('이벤트에 들어가면 적히고, 다음 막의 지도에 나오지 않는다', () => {
    const state = started(1);
    expect(state.run!.seenEvents).toEqual([]);
    enterEvent(state, [], 'kenta_snack');
    expect(state.run!.seenEvents).toEqual(['kenta_snack']);

    let without = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const fresh = started(seed);
      if (eventIds(structuredClone(fresh), 2).includes('kenta_snack')) without++;
      fresh.run!.seenEvents = ['kenta_snack'];
      expect(eventIds(fresh, 2)).not.toContain('kenta_snack');
    }
    // 빼지 않으면 나오는 이벤트여야 위의 확인에 뜻이 있음
    expect(without).toBeGreaterThan(0);
  });

  it('그 막의 이벤트를 모두 봤으면 빼지 않고 다시 쓴다', () => {
    let found = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const state = started(seed);
      state.run!.seenEvents = idsOf(3);
      for (const id of eventIds(state, 3)) {
        expect(idsOf(3)).toContain(id);
        found++;
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it('본 이벤트를 적기 전의 저장은 이번 막에서 지나온 이벤트 칸으로 채운다', () => {
    const state = started(1);
    const node = state.run!.map.nodes.find((n) => n.eventId)!;
    const old = structuredClone(state) as { run: Partial<NonNullable<GameState['run']>> };
    delete old.run.seenEvents;
    expect(parseSavedGame(JSON.stringify(old))?.run?.seenEvents).toEqual([]);
    old.run.path = [node.id];
    expect(parseSavedGame(JSON.stringify(old))?.run?.seenEvents).toEqual([node.eventId]);
  });
});

describe('더한 이벤트 10개 (02 24.2)', () => {
  const added = [
    'rainy_stop',
    'street_tournament',
    'foggy_alley',
    'night_classroom',
    'broken_bridge',
    'small_village',
    'shaking_dark',
    'shelter_night',
    'dark_card_shop',
    'red_fog_signal',
  ];

  it('막별 수가 문서와 같고, 새 이벤트는 한 막에만 나오며 빈 선택지가 없다', () => {
    expect([1, 2, 3].map((act) => idsOf(act).length)).toEqual([14, 18, 15]);
    for (const id of added) {
      const event = getEvents().find((e) => e.id === id)!;
      expect(event.acts).toHaveLength(1);
      for (const c of event.choices) expect(c.effects.length).toBeGreaterThan(0);
    }
  });

  it('모든 선택지가 처리되고 설명 글이 있다', () => {
    for (const id of added) {
      for (const index of [0, 1]) {
        const state = started(3);
        state.run!.hp = 30;
        enterEvent(state, [], id);
        eventChoose(state, [], index);
        expect(describeEventChoice(id, index)).not.toBe('');
        // 고르기가 있으면 고를 것이, 없으면 지도의 다음 칸이 있음
        expect(getLegalActions(state).length, `${id} ${index}`).toBeGreaterThan(0);
        expect(['map', 'event', 'reward']).toContain(state.phase);
      }
    }
  });
});
