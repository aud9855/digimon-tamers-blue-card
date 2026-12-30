// 화면 상태 (03 9.1). GameState를 보관하고 dispatch로만 바꿉니다.
// 행동의 결과(일어난 일)는 재생 줄에 넣어 차례로 보여 주고, 재생 중에는 입력을 막습니다.
import { create } from 'zustand';
import {
  applyAction,
  applyRunResult,
  chooseCosmetic,
  cloneState,
  createInitialState,
  createProfile,
  dailyRun,
  fullUnlocks,
  getLegalActions,
  mergeProfiles,
  recordAchievements,
  recordCodex,
  summarizeRun,
  type Action,
  type CosmeticKind,
  type GameEvent,
  type GameState,
  type Profile,
  type Who,
} from '../core/index';
import { getChip, getTamer } from '../data/index';
import {
  applyEventToView,
  eventDuration,
  shouldPlay,
  windupFor,
  type PlaybackSpeed,
} from './playback';
import { gainsFrom, NO_GAINS, type Gains } from './gains';
import { addDaily, mergeDaily, type DailyResult } from './daily';
import { addHistory, mergeHistory, type HistoryEntry } from './history';
import { setMusicLevel } from './music';
import type { PileKind } from './pile';
import {
  endingSound,
  playFeedback,
  playFeedbackBatch,
  setSoundLevel,
  setVibrationEnabled,
  soundFor,
  soundsForBatch,
  type SoundLevel,
} from './sound';
import type { Records } from './transfer';

/** 열 수 있는 창. PileKind는 덱·카드 더미 보기, battleInfo는 전투의 적·파트너·동료 정보 */
export type Panel =
  | 'settings'
  | 'guide'
  | 'info'
  | 'codex'
  | 'achievements'
  | 'history'
  | 'transfer'
  | 'errors'
  | 'battleInfo'
  | PileKind;

/** 전투 정보 창이 보여 줄 것 */
export type InfoTarget =
  { kind: 'enemy'; index: number } | { kind: 'partner' } | { kind: 'companions' };

/** 재생 중인 일 하나와, 연출에 필요한 덧붙임 정보 */
export interface PlaybackItem {
  event: GameEvent;
  /** cardPlayed일 때 낸 카드 */
  card?: { defId: string; upgraded: boolean };
  /** 같은 종류가 이어질 때도 연출을 다시 시작하도록 매기는 번호 */
  seq: number;
  /** 이 일 다음에 피해를 줄 쪽과 첫 피해까지 남은 시간 (도트 공격 동작의 박자, playback.windupFor) */
  windup?: { who: Who; leadMs: number };
}

export interface GameStore {
  /** 마지막 행동까지 반영된 진짜 상태 */
  state: GameState;
  /** 판 밖의 기록 (02 13.5) */
  profile: Profile;
  /** 끝난 판의 기록, 새것부터 (02 21절) */
  history: HistoryEntry[];
  /** 판 기록 창에서 자세히 보는 기록 (endedAt). 목록이면 null */
  historyId: number | null;
  openHistory: (id: number | null) => void;
  /** 같은 시드·테이머·해저드로 새 판. 하던 판이 있으면 아무것도 하지 않음 */
  replayRun: (entry: HistoryEntry) => void;
  /** 오늘의 판의 기록, 새것부터 (02 23절) */
  daily: DailyResult[];
  /** 지금 판이 오늘의 판이면 그날. 보통 판이면 null */
  dailyDay: number | null;
  /** 그날의 판을 시작. 그날의 기록이 이미 있으면 연습. 하던 판이 있으면 아무것도 하지 않음 */
  startDaily: (day: number) => void;
  /** 가져온 기록을 이 기기의 기록에 합치고, 늘어난 것을 글로 돌려줌 (02 22절) */
  importRecords: (records: Records) => string[];
  /** 이번 판이 끝나며 새로 열린 것 (결과 화면에 보임) */
  unlockNotice: string[];
  /** 알림을 기다리는 새 업적 id (앞에서부터 하나씩 보임, 02 20.3) */
  newAchievements: string[];
  /** 맨 앞 업적 알림을 치움 */
  dismissAchievement: () => void;
  /** 꾸미기를 고름. null은 기본 (02 20.4) */
  chooseCosmetic: (kind: CosmeticKind, id: string | null) => void;
  /** 마지막 행동에서 일어난 일 */
  lastEvents: GameEvent[];
  /** 마지막 행동으로 얻은 것 (보상 화면에 보임) */
  gains: Gains;
  /** 재생 중에 보이는 상태 (재생 중이 아니면 null) */
  view: GameState | null;
  queue: GameEvent[];
  current: PlaybackItem | null;
  speed: PlaybackSpeed;
  /** 열려 있는 창 (설정, 하는 법, 정보, 도감, 덱·더미 보기) */
  panel: Panel | null;
  setPanel: (panel: Panel | null) => void;
  /** 카드를 크게 보는 중이면 그것을 닫는 함수 (CardZoom이 넣고 뺌) */
  closeZoom: (() => void) | null;
  /** 뒤로 가기: 맨 위에 열린 것 하나만 닫음 (크게 보기 → 창) */
  closeTop: () => void;
  /** 전투 정보 창의 대상 (panel이 battleInfo일 때) */
  infoTarget: InfoTarget | null;
  openBattleInfo: (target: InfoTarget) => void;
  /** 하는 법을 본 적이 있는지 (처음 전투에서 한 번 자동으로 보여 줌) */
  seenGuide: boolean;
  setSeenGuide: (seen: boolean) => void;
  dispatch: (action: Action) => void;
  /** 남은 재생을 건너뜀 */
  skipPlayback: () => void;
  setSpeed: (speed: PlaybackSpeed) => void;
  /** 효과음 크기 (02 13.7) */
  sound: SoundLevel;
  setSound: (level: SoundLevel) => void;
  /** 배경음악 크기 (02 13.7) */
  music: SoundLevel;
  setMusic: (level: SoundLevel) => void;
  /** 진동 켜기·끄기 (02 13.7) */
  vibration: boolean;
  setVibration: (on: boolean) => void;
  /** 새 시드로 처음부터 (프로필의 해금 정보로) */
  newGame: (seed?: number) => void;
}

/** 화면 쪽 시드. core가 아니므로 무작위 API를 써도 됩니다. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

/** 프로필의 해금이 늘어난 것을 글로 (화면 표시용, 규칙 계산이 아님) */
export function unlockNotice(before: Profile, after: Profile): string[] {
  const notes: string[] = [];
  for (const id of after.unlocks.tamers) {
    if (!before.unlocks.tamers.includes(id)) notes.push(`새 테이머: ${getTamer(id).name}`);
  }
  for (const id of after.unlocks.startChips) {
    if (!before.unlocks.startChips.includes(id)) notes.push(`새 시작 칩: ${getChip(id).name}`);
  }
  if (after.unlocks.hazard > before.unlocks.hazard) {
    notes.push(`디지털 해저드 ${after.unlocks.hazard}단계가 열렸습니다`);
  }
  return notes;
}

/** 가져오기로 늘어난 것을 글로 (화면 표시용) */
function importNotice(before: Records, after: Records): string[] {
  const had = new Set(before.history.map((e) => e.endedAt));
  const codexSize = ({ codex }: Profile) => codex.forms.length + codex.enemies.length;
  const counts: [string, number][] = [
    ['판 기록', after.history.filter((e) => !had.has(e.endedAt)).length],
    ['오늘의 판', after.daily.length - before.daily.length],
    ['업적', after.profile.achievements.length - before.profile.achievements.length],
    ['도감', codexSize(after.profile) - codexSize(before.profile)],
  ];
  const added = counts.filter(([, n]) => n > 0).map(([name, n]) => `${name} ${n}개`);
  const notes = unlockNotice(before.profile, after.profile);
  if (added.length > 0) notes.unshift(`더한 것: ${added.join(', ')}`);
  if (notes.length > 0) return ['합쳤습니다.', ...notes];
  const same = JSON.stringify(before.profile) === JSON.stringify(after.profile);
  return [same ? '이미 모두 들어 있는 기록입니다.' : '합쳤습니다.'];
}

/** 하던 판이 있는지 (제목·결과 화면이 아님) */
function inRun({ phase }: GameState): boolean {
  return phase !== 'title' && phase !== 'runWon' && phase !== 'runLost';
}

let timer: ReturnType<typeof setTimeout> | null = null;
let seq = 0;

function clearTimer() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

export const useGame = create<GameStore>((set, get) => {
  /** 재생 줄에서 다음 일을 꺼내 보여 줌. 시간이 걸리지 않는 일은 바로 이어서 처리 */
  const step = () => {
    timer = null;
    const { view: start, queue, speed } = get();
    if (!start) return;
    // 한 단계에 한 번만 복사: 시간이 걸리지 않는 일은 같은 복사본에 이어서 반영하고,
    // 보여 줄 일이 나오면 그 복사본을 새 화면 상태로 넘김 (지난 화면 상태는 고치지 않음)
    const view = cloneState(start);
    const rest = queue.slice();
    /** 시간이 걸리지 않아 소리 없이 지나간 일 (판의 끝, 칩·카드·비트 얻기) */
    const passed: GameEvent[] = [];
    while (rest.length > 0) {
      const event = rest.shift() as GameEvent;
      let card: PlaybackItem['card'];
      if (event.type === 'cardPlayed') {
        const c = view.battle?.hand.find((h) => h.uid === event.cardUid);
        if (c) card = { defId: c.defId, upgraded: c.upgraded };
      }
      applyEventToView(view, event);
      const duration = eventDuration(event, speed);
      if (duration > 0) {
        const kind = soundFor(event);
        if (kind) playFeedback(kind);
        const windup = windupFor(event, rest, speed) ?? undefined;
        set({ view, queue: rest, current: { event, card, seq: ++seq, windup } });
        timer = setTimeout(step, duration);
        return;
      }
      passed.push(event);
    }
    // 재생 줄이 끝남: 뒤에 보여 줄 일이 없으므로 지나간 일의 소리를 여기서 냄
    playFeedbackBatch(soundsForBatch(passed, 2));
    set({ view: null, queue: [], current: null });
  };

  return {
    state: createInitialState(randomSeed()),
    profile: createProfile(),
    history: [],
    historyId: null,
    openHistory: (id) => set({ historyId: id }),
    daily: [],
    dailyDay: null,
    startDaily: (day) => {
      if (inRun(get().state)) return;
      const { seed, tamerId } = dailyRun(day);
      get().newGame(seed);
      // 누구나 같은 조건이 되도록 내 해금 대신 모두 열린 것으로 시작
      set({ state: createInitialState(seed, fullUnlocks()), dailyDay: day });
      get().dispatch({ type: 'startRun', tamerId });
    },
    replayRun: ({ seed, tamerId, hazard, daily }) => {
      if (inRun(get().state)) return;
      if (daily !== undefined) return get().startDaily(daily);
      get().newGame(seed);
      const start = getLegalActions(get().state).find(
        (a) => a.type === 'startRun' && a.tamerId === tamerId && (a.hazard ?? 0) === hazard,
      );
      // 열려 있지 않으면(기록을 지운 뒤 등) 제목 화면에서 고르게 둠
      if (start) get().dispatch(start);
    },
    importRecords: (records) => {
      const { profile, history, daily, state } = get();
      const after = {
        profile: mergeProfiles(profile, records.profile),
        history: mergeHistory(history, records.history),
        daily: mergeDaily(daily, records.daily),
      };
      set(after);
      // 제목 화면의 판은 이미 옛 해금으로 만들어져 있으므로 다시 만듦. 하던 판은 그대로 둠
      if (state.phase === 'title') {
        set({ state: createInitialState(state.seed, after.profile.unlocks) });
      }
      return importNotice({ profile, history, daily }, after);
    },
    unlockNotice: [],
    newAchievements: [],
    dismissAchievement: () => set({ newAchievements: get().newAchievements.slice(1) }),
    chooseCosmetic: (kind, id) => set({ profile: chooseCosmetic(get().profile, kind, id) }),
    lastEvents: [],
    gains: NO_GAINS,
    view: null,
    queue: [],
    current: null,
    speed: 'normal',
    panel: null,
    setPanel: (panel) => set({ panel, historyId: null }),
    closeZoom: null,
    closeTop: () => {
      const { closeZoom, panel, historyId } = get();
      if (closeZoom) closeZoom();
      else if (panel === 'history' && historyId !== null) set({ historyId: null });
      else if (panel) set({ panel: null });
    },
    infoTarget: null,
    openBattleInfo: (target) => set({ panel: 'battleInfo', infoTarget: target }),
    seenGuide: false,
    setSeenGuide: (seen) => set({ seenGuide: seen }),
    dispatch: (action) => {
      if (get().view) return; // 재생 중에는 입력을 받지 않음
      const before = get().state;
      const result = applyAction(before, action);
      // 프로필: 판이 끝나면 결과를, 아니면 도감만 (02 13.5)
      const ended = result.events.some((e) => e.type === 'runEnded');
      const recorded = ended
        ? applyRunResult(get().profile, result.state, result.events)
        : recordCodex(get().profile, result.events, result.state);
      const profile = recordAchievements(recorded, before, result.state, result.events);
      const had = get().profile.achievements;
      const added = profile.achievements.filter((id) => !had.includes(id));
      if (added.length > 0) set({ newAchievements: [...get().newAchievements, ...added] });
      if (ended) set({ unlockNotice: unlockNotice(get().profile, profile) });
      const summary = ended ? summarizeRun(result.state, result.events) : null;
      if (summary) {
        const day = get().dailyDay;
        const history = addHistory(
          get().history,
          day === null ? summary : { ...summary, daily: day },
          Date.now(),
        );
        set({ history });
        if (day !== null) {
          set({ daily: addDaily(get().daily, day, summary, history[0]!.endedAt) });
        }
      }
      if (profile !== get().profile) set({ profile });
      const gains = gainsFrom(before, result.events);
      if (shouldPlay(before, result.events, get().speed)) {
        set({
          state: result.state,
          lastEvents: result.events,
          gains,
          // step()이 고치기 전에 복사하므로 그대로 넘겨도 before는 바뀌지 않음
          view: before,
          queue: result.events,
          current: null,
        });
        step();
      } else {
        playFeedbackBatch(soundsForBatch(result.events));
        set({ state: result.state, lastEvents: result.events, gains });
      }
    },
    skipPlayback: () => {
      clearTimer();
      const ending = endingSound(get().queue);
      if (ending) playFeedback(ending);
      set({ view: null, queue: [], current: null });
    },
    setSpeed: (speed) => set({ speed }),
    sound: 'high',
    setSound: (level) => {
      setSoundLevel(level);
      set({ sound: level });
    },
    music: 'high',
    setMusic: (level) => {
      setMusicLevel(level);
      set({ music: level });
    },
    vibration: true,
    setVibration: (on) => {
      setVibrationEnabled(on);
      set({ vibration: on });
    },
    newGame: (seedValue) => {
      clearTimer();
      set({
        state: createInitialState(seedValue ?? randomSeed(), get().profile.unlocks),
        lastEvents: [],
        gains: NO_GAINS,
        unlockNotice: [],
        dailyDay: null,
        view: null,
        queue: [],
        current: null,
        panel: null,
      });
    },
  };
});

/** 화면에 보일 상태: 재생 중이면 재생 중인 상태 */
export function useDisplayState(): GameState {
  return useGame((s) => s.view ?? s.state);
}

export function useIsPlaying(): boolean {
  return useGame((s) => s.view !== null);
}
