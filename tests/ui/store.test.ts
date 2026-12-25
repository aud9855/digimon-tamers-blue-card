import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLegalActions, type Action, type GameState } from '../../src/core/index';
import { constants } from '../../src/data/index';
import { SOUNDS } from '../../src/ui/sound';
import { botBattleState } from '../../src/ui/debug';
import { useGame } from '../../src/ui/store';

beforeEach(() => {
  useGame.getState().newGame(1);
  useGame.getState().setSpeed('off');
});

describe('화면 상태 (03 9.1)', () => {
  it('제목 화면에서 런을 시작하면 국면이 바뀐다', () => {
    expect(useGame.getState().state.phase).toBe('title');
    useGame.getState().dispatch({ type: 'startRun', tamerId: 'takato' });
    expect(useGame.getState().state.phase).toBe('startChip');
    useGame.getState().dispatch({ type: 'chooseStartChip', index: 0 });
    expect(useGame.getState().state.phase).toBe('mutation');
    useGame.getState().dispatch({ type: 'skipMutation' });
    expect(useGame.getState().state.phase).toBe('reward');
    expect(useGame.getState().lastEvents.length).toBeGreaterThan(0);
    useGame.getState().dispatch({ type: 'skipCards' });
    expect(useGame.getState().state.phase).toBe('map');
  });

  it('할 수 있는 행동만 넣어 한 판을 끝까지', () => {
    for (let i = 0; i < 5000; i++) {
      const { state, dispatch } = useGame.getState();
      const legal = getLegalActions(state);
      if (legal.length === 0) break;
      const nonEnd = legal.filter((a) => a.type !== 'endTurn');
      const action = (nonEnd.length > 0 ? nonEnd : legal)[0];
      if (!action) break;
      dispatch(action);
    }
    expect(['runWon', 'runLost']).toContain(useGame.getState().state.phase);
  });

  it('newGame은 제목 화면으로 돌아감', () => {
    useGame.getState().dispatch({ type: 'startRun', tamerId: 'takato' });
    useGame.getState().newGame(2);
    expect(useGame.getState().state.phase).toBe('title');
    expect(useGame.getState().state.seed).toBe(2);
  });
});

describe('뒤로 가기 (closeTop)', () => {
  it('카드 크게 보기를 먼저, 그다음 창을 닫는다', () => {
    let closed = 0;
    const closeZoom = () => {
      closed++;
      useGame.setState({ closeZoom: null });
    };
    useGame.setState({ panel: 'deck', closeZoom });
    useGame.getState().closeTop();
    expect(closed).toBe(1);
    expect(useGame.getState().panel).toBe('deck');
    useGame.getState().closeTop();
    expect(useGame.getState().panel).toBeNull();
    expect(closed).toBe(1);
  });
});

describe('재생 줄 (04 T1-4)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGame.setState({ state: botBattleState(1, 0), lastEvents: [] });
    useGame.getState().setSpeed('normal');
  });
  afterEach(() => vi.useRealTimers());

  function playFirstCard() {
    const state = useGame.getState().state;
    const action = getLegalActions(state).find((a) => a.type === 'playCard');
    if (!action) throw new Error('낼 카드가 없음');
    useGame.getState().dispatch(action);
    return action;
  }

  it('한 행동의 결과를 차례로 보여 주고, 끝나면 진짜 상태로', () => {
    const before = useGame.getState().state;
    playFirstCard();
    const { view, state, current } = useGame.getState();
    expect(view).not.toBeNull();
    expect(current?.event.type).toBe('cardPlayed');
    expect(current?.card).toBeDefined();
    // 보이는 상태는 아직 행동 전에 가깝고, 진짜 상태는 이미 바뀌어 있음
    expect(view?.battle?.hand.length).toBe((before.battle?.hand.length ?? 0) - 1);
    expect(state).not.toBe(before);

    const seen: string[] = [];
    for (let i = 0; i < 50 && useGame.getState().view; i++) {
      seen.push(useGame.getState().current?.event.type ?? '');
      vi.advanceTimersToNextTimer();
    }
    expect(useGame.getState().view).toBeNull();
    expect(seen[0]).toBe('cardPlayed');
  });

  it('재생 중에는 입력을 받지 않는다', () => {
    playFirstCard();
    const state = useGame.getState().state;
    useGame.getState().dispatch({ type: 'endTurn' });
    expect(useGame.getState().state).toBe(state);
  });

  it('건너뛰면 바로 진짜 상태가 보인다', () => {
    playFirstCard();
    useGame.getState().skipPlayback();
    expect(useGame.getState().view).toBeNull();
    useGame.getState().dispatch({ type: 'endTurn' });
    expect(useGame.getState().lastEvents.some((e) => e.type === 'turnEnded')).toBe(true);
  });

  it('턴 끝: 적 행동과 받은 피해가 순서대로 재생된다', () => {
    useGame.getState().dispatch({ type: 'endTurn' });
    const order: string[] = [];
    let hpSeen = useGame.getState().view?.run?.hp ?? 0;
    for (let i = 0; i < 50 && useGame.getState().view; i++) {
      const cur = useGame.getState().current;
      if (cur) order.push(cur.event.type);
      const hp = useGame.getState().view?.run?.hp ?? 0;
      if (cur?.event.type === 'damage' && cur.event.target === 'player') {
        expect(hp).toBe(hpSeen - cur.event.hpLost);
      }
      hpSeen = hp;
      vi.advanceTimersToNextTimer();
    }
    expect(order, JSON.stringify(order)).toContain('turnStarted');
    expect(order.indexOf('enemyMoved')).toBeLessThan(order.indexOf('turnStarted'));
    expect(useGame.getState().state.battle?.turn).toBe(2);
  });

  it('연출 끔이면 재생하지 않음', () => {
    useGame.getState().setSpeed('off');
    playFirstCard();
    expect(useGame.getState().view).toBeNull();
  });

  it('빠르게는 보통보다 짧다', () => {
    playFirstCard();
    let normal = 0;
    while (useGame.getState().view && normal < 20000) {
      vi.advanceTimersByTime(10);
      normal += 10;
    }
    useGame.setState({ state: botBattleState(1, 0), lastEvents: [] });
    useGame.getState().setSpeed('fast');
    playFirstCard();
    let fast = 0;
    while (useGame.getState().view && fast < 20000) {
      vi.advanceTimersByTime(10);
      fast += 10;
    }
    expect(fast).toBeLessThan(normal);
    expect(fast).toBeGreaterThan(0);
  });

  it('도트 공격 박자: 적 행동 뒤 그 적의 첫 피해가 뜨는 때를 windup.leadMs가 정확히 맞힘', () => {
    useGame.getState().dispatch({ type: 'endTurn' });
    let checked = 0;
    let pending: { who: unknown; at: number } | null = null;
    for (let i = 0; i < 200 && useGame.getState().view; i++) {
      const cur = useGame.getState().current;
      const now = Date.now(); // 가짜 시계: 재생 타이머만큼 흐름
      if (cur?.windup) pending = { who: cur.windup.who, at: now + cur.windup.leadMs };
      if (cur?.event.type === 'damage' && pending && cur.event.source === pending.who) {
        expect(now).toBe(pending.at);
        checked++;
        pending = null;
      }
      vi.advanceTimersToNextTimer();
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('판이 끝나는 소리 (02 13.7)', () => {
  /** 울린 음의 시작 주파수. AudioContext는 한 번만 만들어지므로 목록만 비워 씀 */
  const freqs: number[] = [];
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  class FakeContext {
    currentTime = 0;
    state = 'running';
    destination = {};
    createOscillator() {
      return {
        type: 'sine',
        frequency: { ...param, setValueAtTime: (hz: number) => freqs.push(hz) },
        connect: (node: unknown) => node,
        start() {},
        stop() {},
      };
    }
    createGain() {
      return { gain: param, connect: (node: unknown) => node };
    }
  }
  /** 그 소리의 마지막 음(다른 소리에는 없는 음)이 울린 횟수 */
  const count = (kind: 'runWon' | 'runLost') =>
    freqs.filter((hz) => hz === SOUNDS[kind].at(-1)?.freq).length;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { AudioContext: FakeContext });
    freqs.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const MODES = ['normal', 'fast', 'off', '건너뛰기'] as const;

  function run(mode: (typeof MODES)[number], state: GameState, action: Action) {
    useGame.setState({ state, lastEvents: [], view: null });
    useGame.getState().setSpeed(mode === '건너뛰기' ? 'normal' : mode);
    useGame.getState().dispatch(action);
    if (mode === '건너뛰기') useGame.getState().skipPlayback();
    for (let i = 0; i < 100 && useGame.getState().view; i++) vi.advanceTimersToNextTimer();
    expect(useGame.getState().view).toBeNull();
  }

  it.each(MODES)('지는 판, %s: 패배 음악이 한 번', (mode) => {
    const state = structuredClone(botBattleState(1, 0));
    if (state.run) state.run.hp = 1;
    run(mode, state, { type: 'endTurn' });
    expect(useGame.getState().state.phase).toBe('runLost');
    expect(count('runLost')).toBe(1);
    expect(count('runWon')).toBe(0);
  });

  it.each(MODES)('이기는 판, %s: 승리 음악이 한 번', (mode) => {
    const state = structuredClone(botBattleState(1, 0));
    if (!state.run || !state.battle) throw new Error('전투가 아님');
    // 마지막 막 보스에게 한 대만 남은 상태
    state.run.act = constants.ACT_COUNT;
    state.battle.kind = 'boss';
    for (const enemy of state.battle.enemies) enemy.hp = 1;
    state.battle.enemies.length = 1;
    const attack = getLegalActions(state).find((a) => a.type === 'playCard' && a.targetIndex === 0);
    if (!attack) throw new Error('공격 카드가 없음');
    run(mode, state, attack);
    expect(useGame.getState().state.phase).toBe('runWon');
    expect(count('runWon')).toBe(1);
    expect(count('runLost')).toBe(0);
  });
});
