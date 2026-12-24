// 필드 도트 (서바이버 방식, 2026-11-29 사용자 결정): 공식 DS 디지몬 스토리 필드 도트를 원래 픽셀 그대로 몸으로 쓰고
// 부위만 움직인 칸 시트. fielddot/<id>.png(가로 띠) + <id>.json. 출처는 fielddot/SOURCES.md.
// 시트가 있는 디지몬은 원작 렌더 도트(official/)보다 먼저 씁니다 (도트 팩이 있으면 도트 팩이 먼저).
// 이 파일은 계산만 합니다 (그리기는 components/FieldDotSprite.tsx).
import type { GameEvent, Who } from '../../core/index';

export type FieldDotTag = 'idle' | 'run' | 'attack' | 'hit';

export interface FieldDotSheet {
  /** 그림 주소 */
  url: string;
  /** 칸 하나의 크기 (도트 칸) */
  w: number;
  h: number;
  /** 칸마다 보여 주는 시간 (ms) */
  frames: { ms: number }[];
  /** 동작 → [첫 칸, 끝 칸] */
  tags: Partial<Record<FieldDotTag, [number, number]>>;
  /** idle 칸들의 몸 범위 (칸 왼쪽 위 기준): 가로 가운데, 발 아래 가장자리, 너비, 키 */
  body: { cx: number; feet: number; width: number; height: number };
}

type SheetJson = Omit<FieldDotSheet, 'url'> & { image: string };

const jsons = import.meta.glob('./fielddot/*.json', { eager: true, import: 'default' }) as Record<
  string,
  SheetJson
>;
const pngs = import.meta.glob('./fielddot/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const idOf = (path: string) =>
  path
    .split('/')
    .pop()!
    .replace(/\.(json|png)$/, '');

export const FIELD_DOT: Record<string, FieldDotSheet> = Object.fromEntries(
  Object.entries(jsons).flatMap(([path, j]) => {
    const url = pngs[`./fielddot/${j.image}`];
    if (!url) return [];
    const sheet: FieldDotSheet = {
      url,
      w: j.w,
      h: j.h,
      frames: j.frames,
      tags: j.tags,
      body: j.body,
    };
    return [[idOf(path), sheet]];
  }),
);

/**
 * 전투 칸에서 키 이만큼(도트 칸)인 필드 도트가 칸 높이를 채웁니다. 모든 필드 도트를 같은 도트 크기로 그려
 * 디지몬끼리 픽셀 굵기가 같고, 크기 차이는 DS 도트의 원래 키에서 나옵니다 (렌더 그림용 spriteScale은 쓰지 않음).
 */
export const FIELD_DOT_FULL_HEIGHT = 40;

/** 전투 칸 높이 대비 몸 키 (0~1) */
export function fieldDotHeightFrac(sheet: Pick<FieldDotSheet, 'body'>): number {
  return Math.min(1, sheet.body.height / FIELD_DOT_FULL_HEIGHT);
}

/**
 * 동작 tag를 시작하고 t(ms) 지났을 때 보여 줄 칸 (시트 전체 기준 번호).
 * loop면 반복하고, 아니면 끝 칸에 멈추며 done = true. 태그가 없으면 idle, 그것도 없으면 0번 칸.
 */
export function frameAt(
  sheet: Pick<FieldDotSheet, 'frames' | 'tags'>,
  tag: FieldDotTag,
  t: number,
  loop: boolean,
): { frame: number; done: boolean } {
  const range = sheet.tags[tag] ?? sheet.tags.idle;
  if (!range) return { frame: 0, done: true };
  const [from, to] = range;
  let total = 0;
  for (let i = from; i <= to; i++) total += Math.max(1, sheet.frames[i]?.ms ?? 100);
  let rest = Math.max(0, t);
  if (loop) rest %= total;
  else if (rest >= total) return { frame: to, done: true };
  for (let i = from; i <= to; i++) {
    rest -= Math.max(1, sheet.frames[i]?.ms ?? 100);
    if (rest < 0) return { frame: i, done: false };
  }
  return { frame: to, done: !loop };
}

/**
 * 동작 tag를 시작하고 t(ms) 지났을 때, 지금 칸이 바뀌기까지 남은 시간 (ms).
 * 한 번 트는 동작이 끝났으면 Infinity (더 바뀌지 않음). 그리기 고리가 이때만 깨어나게 씀.
 */
export function msToNextFrame(
  sheet: Pick<FieldDotSheet, 'frames' | 'tags'>,
  tag: FieldDotTag,
  t: number,
  loop: boolean,
): number {
  const range = sheet.tags[tag] ?? sheet.tags.idle;
  if (!range) return Infinity;
  const [from, to] = range;
  let total = 0;
  for (let i = from; i <= to; i++) total += Math.max(1, sheet.frames[i]?.ms ?? 100);
  let rest = Math.max(0, t);
  if (loop) rest %= total;
  else if (rest >= total) return Infinity;
  for (let i = from; i <= to; i++) {
    rest -= Math.max(1, sheet.frames[i]?.ms ?? 100);
    if (rest < 0) return -rest;
  }
  return Infinity;
}

/**
 * 공격 동작을 시작하고 타격 칸(공격 동작의 셋째 칸: 예비 동작 둘 뒤 효과가 가장 큰 칸)이 나오기까지의 시간 (ms).
 * 이 순간이 피해 숫자가 뜨는 순간과 맞도록 공격 동작을 미리 시작함.
 */
export function attackStrikeMs(sheet: Pick<FieldDotSheet, 'frames' | 'tags'>): number {
  const range = sheet.tags.attack;
  if (!range) return 0;
  const [from, to] = range;
  const strike = Math.min(from + 2, to);
  let ms = 0;
  for (let i = from; i < strike; i++) ms += Math.max(1, sheet.frames[i]?.ms ?? 100);
  return ms;
}

/** 재생 중인 일 (store의 PlaybackItem 중 동작 신호에 필요한 것) */
export interface DotCueSource {
  event: GameEvent;
  /** 이 일 다음에 피해를 줄 쪽과, 그 첫 피해가 뜨기까지 남은 시간 (playback.windupFor) */
  windup?: { who: Who; leadMs: number };
}

/** 필드 도트 동작 신호: 곧 때림(타격 칸을 leadMs 뒤에 맞춤), 때리는 중, 맞음 */
export type DotCue = { kind: 'windup'; leadMs: number } | { kind: 'attack' } | { kind: 'hit' };

/**
 * 재생 중인 일 → 이 디지몬(who)이 할 동작.
 * 카드를 내거나 적이 행동하는 일에서 곧 피해를 줄 쪽이면 windup, 피해를 주면 attack, 받으면 hit
 * (02 이벤트 'damage'의 source·target).
 */
export function cueFor(item: DotCueSource | null | undefined, who: Who): DotCue | null {
  if (!item) return null;
  if (item.windup && item.windup.who === who) return { kind: 'windup', leadMs: item.windup.leadMs };
  const event = item.event;
  if (event.type !== 'damage') return null;
  if (event.target === who) return { kind: 'hit' };
  if (event.source === who) return { kind: 'attack' };
  return null;
}

/**
 * 칸 높이 boxH·너비 boxW 안에 몸 키가 boxH × heightFrac이 되게 그릴 때 도트 1칸의 화면 크기 (CSS px).
 * 너비가 넘치면 너비에 맞춤. 기기 픽셀 dpr의 정수배로 맞춰 도트가 고르게 보이게 함 (최소 1기기 픽셀).
 */
export function dotScale(
  body: FieldDotSheet['body'],
  boxW: number,
  boxH: number,
  heightFrac: number,
  dpr: number,
): number {
  const raw = Math.min((boxH * heightFrac) / body.height, boxW / body.width);
  const d = Math.max(1, dpr || 1);
  return Math.max(1, Math.round(raw * d)) / d;
}
