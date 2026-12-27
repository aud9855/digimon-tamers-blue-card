// 판 기록의 목록·저장·다시 하기 (02 21절)
import { beforeEach, describe, expect, it } from 'vitest';
import type { RunSummary } from '../../src/core/index';
import { constants } from '../../src/data/index';
import { addHistory, parseHistory, type HistoryEntry } from '../../src/ui/history';
import { useGame } from '../../src/ui/store';
import { botAction } from '../../src/ui/debug';

const SUMMARY: RunSummary = {
  seed: 7,
  tamerId: 'takato',
  won: false,
  act: 2,
  nodes: 9,
  hp: 0,
  maxHp: 80,
  bits: 33,
  maxStage: 'champion',
  hazard: 0,
  mutation: null,
  chips: ['cube_shield'],
  deck: [
    { defId: 'strike', upgraded: false },
    { defId: 'guard', upgraded: true },
  ],
  encounterId: null,
};
const entry = (over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  ...SUMMARY,
  endedAt: 1000,
  ...over,
});

describe('판 기록 목록', () => {
  it('새 기록이 맨 앞이고 정한 수까지만 남는다', () => {
    let list: HistoryEntry[] = [];
    const max = constants.RUN_HISTORY_MAX;
    for (let i = 0; i < max + 5; i++) list = addHistory(list, { ...SUMMARY, seed: i }, 1000 + i);
    expect(list).toHaveLength(max);
    expect(list[0]?.seed).toBe(max + 4);
    expect(list.at(-1)?.seed).toBe(5);
  });

  it('같은 때에 끝났거나 기기 시계가 되돌아가도 기록을 가리키는 값이 겹치지 않는다', () => {
    const list = addHistory(addHistory(addHistory([], SUMMARY, 1000), SUMMARY, 1000), SUMMARY, 5);
    expect(new Set(list.map((e) => e.endedAt)).size).toBe(3);
    expect(parseHistory(JSON.stringify(list))).toEqual(list);
  });

  it('저장했다 불러와도 같고, 깨진 기록만 버린다', () => {
    const good = entry();
    expect(parseHistory(JSON.stringify([good]))).toEqual([good]);
    expect(parseHistory(undefined)).toEqual([]);
    expect(parseHistory('{깨짐')).toEqual([]);
    expect(parseHistory('{}')).toEqual([]);
    // 정수가 아닌 시드로는 다시 할 수 없음
    const seeds = [1.5, 1e20].map((seed) => ({ ...good, seed }));
    const mixed = [null, 3, { seed: 1 }, { ...good, tamerId: '없음' }, ...seeds, good];
    expect(parseHistory(JSON.stringify(mixed))).toEqual([good]);
  });

  it('지금 데이터에 없는 카드·칩·변이·조우만 빼고 보여 준다', () => {
    const old = entry({
      deck: [...SUMMARY.deck, { defId: '지운 카드', upgraded: false }],
      chips: ['cube_shield', '지운 칩'],
      mutation: '지운 변이',
      encounterId: '지운 조우',
    });
    expect(parseHistory(JSON.stringify([old]))).toEqual([entry()]);
  });
});

describe('판 기록과 화면 상태', () => {
  const game = () => useGame.getState();
  beforeEach(() => {
    useGame.setState({ history: [] });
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

  it('끝난 판만 한 번 적히고, 포기한 판은 적히지 않는다', () => {
    game().dispatch({ type: 'startRun', tamerId: 'takato' });
    game().newGame(2);
    expect(game().history).toEqual([]);
    playOut();
    expect(game().history).toHaveLength(1);
    expect(game().history[0]).toMatchObject({ seed: 2, tamerId: 'takato' });
  });

  it('다시 하기: 같은 시드·테이머로 시작하고 지도가 같다', () => {
    game().dispatch({ type: 'startRun', tamerId: 'rika' });
    const map = game().state.run!.map;
    playOut();
    const [done] = game().history;
    game().newGame(99);
    game().setPanel('history');
    game().replayRun(done!);
    expect(game().state.seed).toBe(1);
    expect(game().state.run).toMatchObject({ tamerId: 'rika', hazard: 0 });
    expect(game().state.run!.map).toEqual(map);
    expect(game().panel).toBeNull();
  });

  it('하던 판이 있으면 다시 하기가 그 판을 지우지 않는다', () => {
    game().dispatch({ type: 'startRun', tamerId: 'henry' });
    const before = game().state;
    game().replayRun(entry());
    expect(game().state).toBe(before);
  });

  it('열려 있지 않은 테이머·해저드의 기록이면 제목 화면에 둔다', () => {
    game().replayRun(entry({ hazard: 10 }));
    expect(game().state).toMatchObject({ phase: 'title', seed: 7 });
  });

  it('뒤로 가기: 자세히 보기에서 목록으로, 그다음 창을 닫는다', () => {
    game().setPanel('history');
    game().openHistory(1000);
    game().closeTop();
    expect(game()).toMatchObject({ panel: 'history', historyId: null });
    game().closeTop();
    expect(game().panel).toBeNull();
  });
});
