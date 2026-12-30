import { describe, expect, it } from 'vitest';
import {
  applyRunResult,
  createInitialState,
  applyAction,
  createProfile,
  defaultUnlocks,
  getLegalActions,
  type GameState,
  type Profile,
  SAVE_VERSION,
} from '../../src/core/index';
import { botBattleState } from '../../src/ui/debug';
import {
  isConsistentState,
  isResumable,
  parseProfile,
  parseSavedGame,
  parseSettings,
  withStoredProfile,
} from '../../src/ui/save';

describe('저장 형식 (04 T1-7)', () => {
  it('전투 도중 상태를 JSON으로 저장했다 되살리면 같다', () => {
    const state = botBattleState(3, 7);
    expect(state.phase).toBe('battle');
    expect(parseSavedGame(JSON.stringify(state))).toEqual(state);
  });

  it('버전이 다르거나 깨진 저장은 버린다', () => {
    const state = createInitialState(1);
    expect(parseSavedGame(JSON.stringify({ ...state, version: SAVE_VERSION + 1 }))).toBeNull();
    expect(parseSavedGame('{깨짐')).toBeNull();
    expect(parseSavedGame(undefined)).toBeNull();
    expect(parseSavedGame(JSON.stringify({ phase: 'map' }))).toBeNull();
  });

  it('제목·결과 화면은 이어 하지 않는다', () => {
    expect(isResumable(createInitialState(1))).toBe(false);
    expect(isResumable(botBattleState(3, 7))).toBe(true);
    expect(isResumable({ ...createInitialState(1), phase: 'runLost' })).toBe(false);
  });

  it('설정: 모르는 값은 기본값', () => {
    expect(parseSettings({ speed: 'fast', seenGuide: true, sound: false })).toEqual({
      speed: 'fast',
      seenGuide: true,
      sound: 'off',
      music: 'off',
      vibration: false,
    });
    // 효과음은 처음에 켜져 있음 (예전 설정에는 sound가 없음)
    expect(parseSettings({ speed: 'warp' })).toEqual({
      speed: 'normal',
      seenGuide: false,
      sound: 'high',
      music: 'high',
      vibration: true,
    });
    expect(parseSettings(undefined)).toEqual({
      speed: 'normal',
      seenGuide: false,
      sound: 'high',
      music: 'high',
      vibration: true,
    });
  });

  it('설정: 예전의 소리 켜기·끄기를 살리고, 새 값은 그대로 읽음', () => {
    // 켜 둔 사람은 전과 같은 크기, 꺼 둔 사람은 소리도 진동도 없이
    expect(parseSettings({ sound: true })).toMatchObject({ sound: 'high', vibration: true });
    expect(parseSettings({ sound: false })).toMatchObject({ sound: 'off', vibration: false });
    expect(parseSettings({ sound: 'loud' })).toMatchObject({ sound: 'high' });
    for (const sound of ['off', 'low', 'high'] as const) {
      for (const music of ['off', 'low', 'high'] as const) {
        for (const vibration of [true, false]) {
          const saved = { speed: 'normal' as const, seenGuide: true, sound, music, vibration };
          expect(parseSettings(saved)).toEqual(saved);
        }
      }
    }
    // 배경음악이 생기기 전의 설정은 효과음과 같은 크기로
    expect(parseSettings({ sound: 'low' })).toMatchObject({ music: 'low' });
    expect(parseSettings({ sound: 'low', music: 'loud' })).toMatchObject({ music: 'low' });
  });
});

describe('프로필 저장 (02 13.5)', () => {
  it('JSON으로 저장했다 되살리면 같다', () => {
    const p = applyRunResult(createProfile(), { ...createInitialState(1), phase: 'title' }, []);
    expect(parseProfile(JSON.stringify(p))).toEqual(p);
  });

  it('업적이 생기기 전의 프로필은 남은 기록으로 채움 (02 20.1)', () => {
    const old: Partial<Profile> = createProfile();
    delete old.achievements;
    delete old.battleGuards;
    delete old.tracking;
    const saved = { ...old, runs: { rika: { played: 2, won: 1 } } };
    const p = parseProfile(JSON.stringify(saved));
    expect(p.achievements).toEqual(['win_rika']);
    expect(p.battleGuards).toBe(0);
    expect(p.tracking).toEqual(createProfile().tracking);
    expect(p.runs).toEqual(saved.runs);
  });

  it('없거나 깨졌거나 버전이 다르면 새 프로필', () => {
    expect(parseProfile(undefined)).toEqual(createProfile());
    expect(parseProfile('{깨짐')).toEqual(createProfile());
    expect(parseProfile(JSON.stringify({ ...createProfile(), version: 99 }))).toEqual(
      createProfile(),
    );
    expect(parseProfile(JSON.stringify({ ...createProfile(), codex: { forms: 1 } }))).toEqual(
      createProfile(),
    );
  });

  it('버전 1 저장(해금 정보 없음)은 처음 해금 상태로 이어 함', () => {
    const state = botBattleState(3, 7);
    const old: Partial<typeof state> = { ...state };
    delete old.unlocks;
    const restored = parseSavedGame(JSON.stringify({ ...old, version: 1 }));
    expect(restored?.version).toBe(SAVE_VERSION);
    expect(restored?.unlocks).toEqual(defaultUnlocks());
  });
});

describe('국면과 상태가 맞는 저장만 이어 함 (빈 화면 막기)', () => {
  it('맞는 저장은 그대로', () => {
    const state = botBattleState(3, 7);
    expect(isConsistentState(state)).toBe(true);
    expect(isConsistentState(createInitialState(1))).toBe(true);
  });

  it('판이 없는 지도, 대기 정보가 다른 보상, 전투 정보가 없는 전투는 버림', () => {
    const state = botBattleState(3, 7);
    expect(parseSavedGame(JSON.stringify({ ...state, phase: 'map', run: null }))).toBeNull();
    expect(parseSavedGame(JSON.stringify({ ...state, phase: 'reward', pending: null }))).toBeNull();
    expect(parseSavedGame(JSON.stringify({ ...state, battle: null }))).toBeNull();
    expect(parseSavedGame(JSON.stringify(state))).toEqual(state);
  });
});

describe('1단계 저장 (버전 1, 2단계 필드 없음) 이어 하기', () => {
  /** 1단계 때의 모양: 2·3단계에 생긴 필드를 지움 */
  function stage1(state: GameState): unknown {
    type Loose = Record<string, unknown>;
    const s = structuredClone(state) as unknown as Loose & {
      run: Loose | null;
      battle: Loose | null;
    };
    s.version = 1;
    delete s.unlocks;
    for (const key of ['formTraits', 'hazard', 'pastNodes', 'mutation'])
      if (s.run) delete s.run[key];
    delete (s.rng as Record<string, unknown> | undefined)?.mutation;
    for (const key of ['companions', 'cardsPlayedThisTurn', 'rampage', 'handChoice']) {
      if (s.battle) delete s.battle[key];
    }
    return s;
  }

  it('빠진 필드를 채워 되살리고, 그 뒤로 계속 둘 수 있음', () => {
    for (const steps of [0, 3, 7]) {
      const restored = parseSavedGame(JSON.stringify(stage1(botBattleState(3, steps))));
      expect(restored).not.toBeNull();
      if (!restored) return;
      expect(restored.battle?.companions).toEqual([]);
      expect(restored.run?.formTraits).toEqual({});
      expect(restored.run?.mutation).toBeNull();
      expect(restored.rng.mutation).toBe(createInitialState(restored.seed).rng.mutation);
      // 지난 막 칸 수: 1막이면 0 (02 13.10과 같은 콘텐츠 2차에 생긴 통계 필드)
      expect(restored.run?.pastNodes).toBe(((restored.run?.act ?? 1) - 1) * 8);
      let state = restored;
      for (let i = 0; i < 40; i++) {
        const legal = getLegalActions(state);
        if (legal.length === 0) break;
        const action = legal.find((a) => a.type === 'endTurn') ?? legal[0];
        if (!action) break;
        state = applyAction(state, action).state;
      }
    }
  });

  it('지금 데이터에 없는 카드가 든 저장은 버림', () => {
    const s = stage1(botBattleState(3, 7)) as { run: { deck: { defId: string }[] } };
    const first = s.run.deck[0];
    if (first) first.defId = 'no_such_card';
    expect(parseSavedGame(JSON.stringify(s))).toBeNull();
  });
});

describe('기록 저장은 덮어쓰지 않고 합침 (02 22절)', () => {
  const stored: Profile = {
    ...createProfile(),
    runs: { takato: { played: 5, won: 2 } },
    achievements: ['win_takato'],
    cosmetics: { cardBack: 'back_takato', title: null },
  };

  it('읽지 못해 빈 프로필로 시작했어도 저장된 기록이 남는다', () => {
    const mine: Profile = { ...createProfile(), runs: { rika: { played: 1, won: 0 } } };
    const saved = withStoredProfile(mine, JSON.stringify(stored));
    expect(saved.runs).toEqual({ ...stored.runs, ...mine.runs });
    expect(saved.achievements).toContain('win_takato');
  });

  it('꾸미기를 기본으로 되돌린 것은 그대로 저장된다', () => {
    const mine: Profile = { ...stored, cosmetics: { cardBack: null, title: null } };
    expect(withStoredProfile(mine, JSON.stringify(stored)).cosmetics).toEqual(mine.cosmetics);
  });

  it('저장된 것이 없거나 깨졌으면 지금 프로필을 저장한다', () => {
    const mine = parseProfile(JSON.stringify(stored));
    expect(withStoredProfile(mine, undefined)).toEqual(withStoredProfile(mine, '{깨짐'));
    expect(withStoredProfile(mine, undefined).runs).toEqual(stored.runs);
  });
});
