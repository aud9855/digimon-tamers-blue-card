// 오늘의 판의 기록과 화면 상태 (02 23절)
import { beforeEach, describe, expect, it } from 'vitest';
import { createProfile, dailyRun, type RunSummary } from '../../src/core/index';
import { constants } from '../../src/data/index';
import {
  addDaily,
  dailyStreak,
  dayLabel,
  dayOf,
  mergeDaily,
  parseDaily,
  type DailyResult,
} from '../../src/ui/daily';
import { botAction } from '../../src/ui/debug';
import { parseSavedDaily } from '../../src/ui/save';
import { useGame } from '../../src/ui/store';
import { decodeRecords, encodeRecords, type Records } from '../../src/ui/transfer';

const result = (day: number, over: Partial<DailyResult> = {}): DailyResult => ({
  day,
  tamerId: 'takato',
  won: false,
  act: 2,
  nodes: 12,
  endedAt: day * 1000,
  ...over,
});
const summary = { tamerId: 'rika', won: true, act: 3, nodes: 40 } as RunSummary;

describe('오늘의 판 기록', () => {
  it('기기 시계의 날짜로 센다: 자정에 바뀌고 해와 달을 넘어도 하루씩', () => {
    const day = dayOf(new Date(2026, 11, 31, 23, 59, 59));
    expect(dayOf(new Date(2026, 11, 31, 0, 0, 0))).toBe(day);
    expect(dayOf(new Date(2027, 0, 1, 0, 0, 0))).toBe(day + 1);
    expect([dayLabel(day), dayLabel(day + 1)]).toEqual(['12월 31일', '1월 1일']);
  });

  it('그날의 첫 기록만 남고, 정한 날 수까지만 둔다', () => {
    const one = addDaily([], 100, summary, 5);
    expect(one).toEqual([{ day: 100, tamerId: 'rika', won: true, act: 3, nodes: 40, endedAt: 5 }]);
    expect(addDaily(one, 100, { ...summary, won: false }, 9)).toBe(one);
    const full = Array.from({ length: constants.DAILY_MAX }, (_, i) => result(1000 - i));
    const next = addDaily(full, 1001, summary, 9);
    expect(next).toHaveLength(constants.DAILY_MAX);
    expect(next[0]?.day).toBe(1001);
  });

  it('이어서 한 날: 오늘을 아직 안 했으면 어제까지, 하루라도 빠지면 끊긴다', () => {
    const list = [result(10), result(9), result(8), result(6)];
    expect(dailyStreak(list, 10)).toBe(3);
    expect(dailyStreak(list, 11)).toBe(3);
    expect(dailyStreak(list, 12)).toBe(0);
    expect(dailyStreak([], 10)).toBe(0);
  });

  it('합치기: 같은 날은 먼저 끝낸 것, 순서를 바꾸거나 다시 합쳐도 같다', () => {
    const a = [result(10, { endedAt: 50, won: true }), result(8)];
    const b = [result(10, { endedAt: 40 }), result(9)];
    const merged = mergeDaily(a, b);
    expect(merged).toEqual([b[0], b[1], a[1]]);
    expect(mergeDaily(b, a)).toEqual(merged);
    expect(mergeDaily(merged, b)).toEqual(merged);
  });

  it('저장: 깨진 기록만 버린다', () => {
    const good = result(10);
    const raw = [good, null, { day: 3 }, result(9, { tamerId: '없음' as 'takato' }), result(-1)];
    expect(parseDaily(raw)).toEqual([good]);
    expect(parseSavedDaily(JSON.stringify({ results: raw, day: 10 }))).toEqual({
      results: [good],
      day: 10,
    });
    for (const bad of [undefined, 'null', '{', '{"day":"x"}'])
      expect(parseSavedDaily(bad)).toEqual({ results: [], day: null });
  });

  it('기록 코드에 함께 담기고, 오늘의 판이 없던 코드도 읽는다', async () => {
    const records: Records = { profile: createProfile(), history: [], daily: [result(10)] };
    expect(await decodeRecords(await encodeRecords(records))).toEqual(records);
    const old = { profile: records.profile, history: [] } as unknown as Records;
    expect(await decodeRecords(await encodeRecords(old))).toEqual({ ...records, daily: [] });
  });
});

describe('오늘의 판 진행', () => {
  const game = () => useGame.getState();
  /** 황주연의 날: 처음에는 열려 있지 않은 테이머 */
  const DAY = Array.from({ length: 6 }, (_, i) => 20_000 + i).find(
    (d) => dailyRun(d).tamerId === 'jeri',
  )!;
  beforeEach(() => {
    useGame.setState({ history: [], daily: [], profile: createProfile(), newAchievements: [] });
    game().newGame(1);
    game().setSpeed('off');
  });
  function playOut() {
    for (let i = 0; i < 5000; i++) {
      const action = botAction(game().state);
      if (!action) return;
      game().dispatch(action);
    }
  }

  it('열리지 않은 테이머의 날도 시작되고, 내 해금은 그대로다', () => {
    game().startDaily(DAY);
    expect(game().state).toMatchObject({ seed: DAY, run: { tamerId: 'jeri', hazard: 0 } });
    expect(game().dailyDay).toBe(DAY);
    expect(game().profile.unlocks).toEqual(createProfile().unlocks);
    game().newGame();
    expect(game().dailyDay).toBeNull();
    expect(game().state.unlocks).toEqual(game().profile.unlocks);
  });

  it('포기하면 기록이 없고, 처음 끝낸 판만 기록되고, 판 기록에서 다시 하면 연습이다', () => {
    game().startDaily(DAY);
    game().newGame();
    expect(game().daily).toEqual([]);

    game().startDaily(DAY);
    const start = game().state;
    playOut();
    const [first] = game().daily;
    const [entry] = game().history;
    expect(first).toMatchObject({ day: DAY, tamerId: 'jeri', endedAt: entry!.endedAt });
    expect(entry!.daily).toBe(DAY);

    game().replayRun(entry!);
    expect(game().state).toEqual(start);
    playOut();
    expect(game().daily).toEqual([first]);
    expect(game().history).toHaveLength(2);
  });

  it('보통 판은 오늘의 판 기록에 들어가지 않고, 하던 판이 있으면 시작하지 않는다', () => {
    game().dispatch({ type: 'startRun', tamerId: 'takato' });
    const before = game().state;
    game().startDaily(DAY);
    expect(game().state).toBe(before);
    playOut();
    expect(game().daily).toEqual([]);
    expect(game().history[0]!.daily).toBeUndefined();
  });
});
