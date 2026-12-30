// IndexedDB 저장·불러오기 (03 9.1). 라이브러리 없이 브라우저 기본 API만 씀.
import {
  backfillAchievements,
  createProfile,
  defaultUnlocks,
  initialRngState,
  mergeProfiles,
  PROFILE_VERSION,
  SAVE_VERSION,
  type GameState,
  type Profile,
} from '../core/index';
import { constants, getCard, getEnemy, getGoal, getMutation, getTamer } from '../data/index';
import type { TamerId } from '../core/index';
import { recordError } from './errorLog';
import { mergeDaily, parseDaily, type DailyResult } from './daily';
import { mergeHistory, parseHistory, type HistoryEntry } from './history';
import { renameSavedIds } from './saveRenames';
import type { PlaybackSpeed } from './playback';
import type { SoundLevel } from './sound';

const DB_NAME = 'digimon-blue-card';
const STORE = 'save';
const GAME_KEY = 'game';
const SETTINGS_KEY = 'settings';
const PROFILE_KEY = 'profile';
const HISTORY_KEY = 'history';
const DAILY_KEY = 'daily';

export interface Settings {
  speed: PlaybackSpeed;
  seenGuide: boolean;
  /** 효과음 크기 (02 13.7). 예전 저장에는 켜기·끄기(true·false)로 들어 있음 */
  sound: SoundLevel;
  /** 배경음악 크기 (02 13.7) */
  music: SoundLevel;
  /** 진동 (02 13.7) */
  vibration: boolean;
}

const SPEEDS: PlaybackSpeed[] = ['normal', 'fast', 'off'];
const SOUND_LEVELS: SoundLevel[] = ['off', 'low', 'high'];

/** 예전 설정의 false는 끔, true나 없는 값은 크게 (전과 같은 크기) */
function parseSoundLevel(raw: unknown): SoundLevel {
  if (raw === false) return 'off';
  return SOUND_LEVELS.find((l) => l === raw) ?? 'high';
}

function available(): boolean {
  return typeof indexedDB !== 'undefined';
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function put(key: string, value: unknown): Promise<void> {
  if (!available()) return;
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/**
 * 저장된 값을 읽어 고쳐 씀. 읽기와 쓰기가 한 묶음이라 다른 탭의 저장이 사이에 끼지 않음.
 * 쌓이는 기록(프로필·판 기록·오늘의 판)은 put 대신 이것으로 합쳐 저장함: 열 때 읽기가 실패했거나
 * 다른 탭에서 기록이 늘었어도 지워지지 않게
 */
async function update(key: string, next: (stored: unknown) => unknown): Promise<void> {
  if (!available()) return;
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const req = store.get(key);
      req.onsuccess = () => store.put(next(req.result), key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function remove(key: string): Promise<void> {
  if (!available()) return;
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function get(key: string): Promise<unknown> {
  if (!available()) return undefined;
  const db = await open();
  const value = await new Promise<unknown>((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return value;
}

/** 국면마다 있어야 하는 대기 정보 (02 2절의 표) */
const PENDING_OF: Partial<Record<GameState['phase'], string | string[]>> = {
  startChip: 'startChip',
  mutation: 'mutation',
  reward: 'reward',
  shop: 'shop',
  rest: 'rest',
  event: ['event', 'eventCard'],
  treasure: 'treasure',
  actClear: 'actClear',
};

/**
 * 국면과 상태가 맞는지 (화면이 그릴 수 있는지).
 * 맞지 않으면 화면이 아무것도 그리지 못해 빈 화면이 되므로, 그런 저장은 이어 하지 않습니다.
 */
export function isConsistentState(state: GameState): boolean {
  if (state.phase === 'title') return true;
  const run = state.run as Partial<NonNullable<GameState['run']>> | null;
  if (!run || !Array.isArray(run.deck) || !Array.isArray(run.chips) || !run.map) return false;
  if (!Array.isArray(run.map.nodes) || !Array.isArray(run.path) || typeof run.hp !== 'number') {
    return false;
  }
  if (state.phase === 'battle') {
    const b = state.battle;
    if (!b) return false;
    const lists = [b.hand, b.enemies, b.drawPile, b.discardPile, b.exhaustPile, b.companions];
    if (!lists.every(Array.isArray)) return false;
  }
  // 지금 데이터에 없는 카드·적이 있으면 그릴 수 없음
  try {
    const cards = [
      ...run.deck,
      ...(state.battle
        ? [
            ...state.battle.hand,
            ...state.battle.drawPile,
            ...state.battle.discardPile,
            ...state.battle.exhaustPile,
            ...state.battle.companions,
          ]
        : []),
    ];
    for (const c of cards) getCard(c.defId);
    for (const e of state.battle?.enemies ?? []) getEnemy(e.defId);
    getTamer(run.tamerId as TamerId);
    if (run.mutation) getMutation(run.mutation);
    if (state.battle?.goal) getGoal(state.battle.goal.id);
    if (state.pending?.kind === 'mutation') state.pending.mutationIds.forEach(getMutation);
  } catch {
    return false;
  }
  const kind = PENDING_OF[state.phase];
  if (kind && !([] as string[]).concat(kind).includes(state.pending?.kind ?? '')) return false;
  return true;
}

/**
 * 나중 단계에서 생긴 필드를 기본값으로 채움.
 * 저장 버전 1은 1단계와 2단계에 함께 쓰였고, 1단계 저장에는 2단계의 필드(동료 등)가 없습니다.
 * 기본값은 그 필드가 생기기 전의 규칙과 같은 뜻입니다 (동료 없음, 형태 특성 없음, 해저드 0 등).
 */
export function fillMissingFields(state: GameState): void {
  const run = state.run as (Partial<NonNullable<GameState['run']>> & object) | null;
  if (run) {
    run.formTraits ??= {};
    run.hazard ??= 0;
    run.removalsBought ??= 0;
    // 변이가 생기기 전의 판은 변이 없음 (02 15.1)
    run.mutation ??= null;
    // 지난 막은 끝까지(지도 줄 + 보스) 지나왔으므로 그 수로 채움
    // 본 이벤트를 적기 전의 판: 이번 막에서 지나온 이벤트 칸만 알 수 있음 (02 24.1)
    run.seenEvents ??= (run.map?.nodes ?? []).flatMap((n) =>
      n.eventId && run.path?.includes(n.id) ? [n.eventId] : [],
    );
    run.pastNodes ??= ((run.act ?? 1) - 1) * (constants.MAP_ROWS + 1);
  }
  // 새 난수 줄기 mutation (02 15.1): 다른 줄기와 따로라 시드에서 처음 값을 만들어 채움
  const rng = state.rng as Partial<GameState['rng']>;
  rng.mutation ??= initialRngState(state.seed).mutation;
  // 전투 목표의 줄기 (02 19.1)
  rng.goal ??= initialRngState(state.seed).goal;
  const battle = state.battle as (Partial<NonNullable<GameState['battle']>> & object) | null;
  if (battle) {
    battle.companions ??= [];
    battle.cardsPlayedThisTurn ??= 0;
    battle.rampage ??= false;
    battle.handChoice ??= null;
    battle.exhaustPile ??= [];
    battle.evolveCount ??= 0;
    for (const enemy of battle.enemies ?? []) {
      const e = enemy as Partial<typeof enemy> & object;
      e.usedReactions ??= [];
      e.reacting ??= false;
    }
  }
  const pending = state.pending as { kind?: string; traitStage?: unknown } | null;
  if (pending?.kind === 'actClear') pending.traitStage ??= null;
}

/** 저장된 값이 이 버전의 게임 상태인지 확인. 아니면 null (깨진 저장, 옛 버전) */
export function parseSavedGame(raw: unknown): GameState | null {
  if (typeof raw !== 'string') return null;
  try {
    const value = JSON.parse(raw) as Partial<GameState>;
    if (typeof value.phase !== 'string') return null;
    if (typeof value.seed !== 'number' || !value.rng) return null;
    // 버전 1 → 2: 해금 정보가 생김 (02 13.5). 1단계·2단계의 판은 처음 해금 상태로 이어 함
    let state: GameState;
    if (value.version === 1) {
      state = { ...value, version: SAVE_VERSION, unlocks: defaultUnlocks() } as GameState;
    } else if (value.version === SAVE_VERSION && value.unlocks) {
      state = value as GameState;
    } else {
      return null;
    }
    // 데이터에서 바꾼 id를 새 id로 (saveRenames.ts)
    renameSavedIds(state);
    fillMissingFields(state);
    return isConsistentState(state) ? state : null;
  } catch {
    return null;
  }
}

export function parseSettings(raw: unknown): Settings {
  const value = (raw ?? {}) as Partial<Settings>;
  const sound = parseSoundLevel(value.sound);
  return {
    speed: SPEEDS.includes(value.speed as PlaybackSpeed)
      ? (value.speed as PlaybackSpeed)
      : 'normal',
    seenGuide: value.seenGuide === true,
    sound,
    // 배경음악이 생기기 전의 설정: 효과음과 같은 크기로 시작 (소리를 꺼 둔 사람은 음악도 없음)
    music: SOUND_LEVELS.find((l) => l === value.music) ?? sound,
    // 진동이 생기기 전의 설정: 소리를 꺼 둔 사람은 진동도 끈 채로 시작
    vibration: typeof value.vibration === 'boolean' ? value.vibration : sound !== 'off',
  };
}

/** 저장된 프로필. 깨졌거나 없으면 새 프로필 (빠진 칸은 새 프로필의 값으로 채움) */
export function parseProfile(raw: unknown): Profile {
  const fresh = createProfile();
  if (typeof raw !== 'string') return fresh;
  try {
    const value = JSON.parse(raw) as Partial<Profile>;
    if (value.version !== PROFILE_VERSION) return fresh;
    const unlocks = { ...fresh.unlocks, ...(value.unlocks ?? {}) };
    const codex = { ...fresh.codex, ...(value.codex ?? {}) };
    if (!Array.isArray(unlocks.tamers) || !Array.isArray(unlocks.startChips)) return fresh;
    if (!Array.isArray(codex.forms) || !Array.isArray(codex.enemies)) return fresh;
    // 업적이 생기기 전의 프로필: 남은 기록으로 인정되는 것은 바로 적음 (02 20.1)
    return backfillAchievements({
      version: PROFILE_VERSION,
      runs: value.runs ?? {},
      unlocks,
      codex,
      achievements: Array.isArray(value.achievements) ? value.achievements : [],
      battleGuards: typeof value.battleGuards === 'number' ? value.battleGuards : 0,
      // 셈이 없던 프로필: 진행 중인 판은 처음부터 본 것이 아니므로 null로 시작 (02 20.2)
      tracking: value.tracking ?? fresh.tracking,
      // 꾸미기가 없던 프로필은 기본으로 (02 20.4)
      cosmetics: { ...fresh.cosmetics, ...(value.cosmetics ?? {}) },
    });
  } catch {
    return fresh;
  }
}

/** 저장된 프로필과 합친 것. 꾸미기는 "기본"도 고른 것이므로 지금 것을 그대로 씀 */
export function withStoredProfile(profile: Profile, stored: unknown): Profile {
  return { ...mergeProfiles(profile, parseProfile(stored)), cosmetics: profile.cosmetics };
}

export async function saveProfile(profile: Profile): Promise<void> {
  await update(PROFILE_KEY, (stored) => JSON.stringify(withStoredProfile(profile, stored)));
}

export async function loadProfile(): Promise<Profile> {
  try {
    return parseProfile(await get(PROFILE_KEY));
  } catch (error) {
    recordError('save', error, '프로필 읽기 실패');
    return createProfile();
  }
}

/** 판 기록 (02 21절) */
export async function saveHistory(history: readonly HistoryEntry[]): Promise<void> {
  await update(HISTORY_KEY, (stored) =>
    JSON.stringify(mergeHistory(history, parseHistory(stored))),
  );
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  try {
    return parseHistory(await get(HISTORY_KEY));
  } catch (error) {
    recordError('save', error, '판 기록 읽기 실패');
    return [];
  }
}

/** 오늘의 판의 기록과, 하던 판이 오늘의 판이면 그날 (02 23절) */
export interface SavedDaily {
  results: DailyResult[];
  day: number | null;
}

export function parseSavedDaily(raw: unknown): SavedDaily {
  try {
    const value = JSON.parse(String(raw)) as { results?: unknown; day?: unknown } | null;
    const day = Number.isSafeInteger(value?.day) ? (value?.day as number) : null;
    return { results: parseDaily(value?.results), day };
  } catch {
    return { results: [], day: null };
  }
}

export async function saveDaily({ results, day }: SavedDaily): Promise<void> {
  await update(DAILY_KEY, (stored) =>
    JSON.stringify({ results: mergeDaily(results, parseSavedDaily(stored).results), day }),
  );
}

export async function loadDaily(): Promise<SavedDaily> {
  try {
    return parseSavedDaily(await get(DAILY_KEY));
  } catch (error) {
    recordError('save', error, '오늘의 판 읽기 실패');
    return parseSavedDaily(undefined);
  }
}

/** 저장 형식은 JSON 문자열 (03 5절 약속 5: JSON으로 되살릴 수 있어야 함) */
export async function saveGame(state: GameState): Promise<void> {
  await put(GAME_KEY, JSON.stringify(state));
}

/** 진행 중인 판만 지움 (오류 화면의 "저장 지우고 처음으로") */
export async function clearSavedGame(): Promise<void> {
  await remove(GAME_KEY);
}

export async function loadGame(): Promise<GameState | null> {
  try {
    const raw = await get(GAME_KEY);
    const state = parseSavedGame(raw);
    if (raw !== undefined && !state) recordError('save', '하던 판을 이어 할 수 없는 저장');
    return state;
  } catch (error) {
    recordError('save', error, '하던 판 읽기 실패');
    return null;
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await put(SETTINGS_KEY, settings);
}

export async function loadSettings(): Promise<Settings> {
  try {
    return parseSettings(await get(SETTINGS_KEY));
  } catch (error) {
    recordError('save', error, '설정 읽기 실패');
    return parseSettings(undefined);
  }
}

/** 이어 할 판인지 (제목·결과 화면은 이어 하지 않음) */
export function isResumable(state: GameState): boolean {
  return state.phase !== 'title' && state.phase !== 'runWon' && state.phase !== 'runLost';
}

const SPRITE_PACK_KEY = 'spritePack';

/** 도트 팩 (04 P1): id → 그림 파일. 이 기기에만 저장 */
export async function saveSpritePack(pack: Record<string, Blob>): Promise<void> {
  await put(SPRITE_PACK_KEY, pack);
}

export async function loadSpritePack(): Promise<Record<string, Blob>> {
  try {
    const raw = await get(SPRITE_PACK_KEY);
    if (!raw || typeof raw !== 'object') return {};
    const out: Record<string, Blob> = {};
    for (const [id, blob] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof Blob !== 'undefined' && blob instanceof Blob) out[id] = blob;
    }
    return out;
  } catch {
    return {};
  }
}

export async function clearSpritePack(): Promise<void> {
  await remove(SPRITE_PACK_KEY);
}
