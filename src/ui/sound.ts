// 효과음과 진동 (02 13.7): 소리는 Web Audio로 코드에서 합성합니다. 소리 파일은 쓰지 않습니다.
// 규칙이 아니라 화면의 일이므로 core는 이 파일을 모릅니다.
import type { GameEvent } from '../core/index';
import { getCard, getForms } from '../data/index';

export type SoundKind =
  | 'card'
  | 'hit'
  | 'hurt'
  | 'block'
  | 'shield'
  | 'heal'
  | 'evolve'
  | 'rampage'
  | 'enemyDown'
  | 'win'
  | 'runWon'
  | 'runLost'
  | 'step'
  | 'cardGain'
  | 'bits'
  | 'chip'
  | 'upgrade'
  | 'turn'
  | 'accel'
  | 'debuff';

/** 효과음과 배경음악의 크기 (설정) */
export type SoundLevel = 'off' | 'low' | 'high';

const LEVEL_GAIN: Record<SoundLevel, number> = { off: 0, low: 0.35, high: 1 };

/** 한 음: 주파수(Hz), 시작(초), 길이(초), 파형, 크기, 끝 주파수(미끄러짐) */
interface Tone {
  freq: number;
  at: number;
  dur: number;
  wave: OscillatorType;
  gain: number;
  to?: number;
}

const tone = (
  freq: number,
  at: number,
  dur: number,
  wave: OscillatorType = 'square',
  gain = 0.12,
  to?: number,
): Tone => (to === undefined ? { freq, at, dur, wave, gain } : { freq, at, dur, wave, gain, to });

/** 소리마다 음 목록 (직접 만든 짧은 효과음) */
export const SOUNDS: Record<SoundKind, Tone[]> = {
  card: [tone(660, 0, 0.05, 'triangle', 0.1, 880)],
  hit: [tone(220, 0, 0.08, 'square', 0.12, 90), tone(110, 0, 0.06, 'sawtooth', 0.06)],
  hurt: [tone(160, 0, 0.14, 'sawtooth', 0.12, 60)],
  block: [tone(880, 0, 0.05, 'square', 0.06, 700)],
  shield: [tone(440, 0, 0.08, 'triangle', 0.1, 660), tone(660, 0.06, 0.08, 'triangle', 0.08)],
  heal: [tone(523, 0, 0.1, 'sine', 0.12), tone(784, 0.08, 0.14, 'sine', 0.1)],
  evolve: [
    tone(392, 0, 0.09, 'square', 0.08),
    tone(523, 0.08, 0.09, 'square', 0.08),
    tone(659, 0.16, 0.09, 'square', 0.08),
    tone(784, 0.24, 0.25, 'triangle', 0.12, 1046),
  ],
  rampage: [
    tone(110, 0, 0.5, 'sawtooth', 0.14, 55),
    tone(116, 0, 0.5, 'sawtooth', 0.1, 58),
    tone(880, 0.3, 0.3, 'square', 0.05, 220),
  ],
  enemyDown: [tone(330, 0, 0.18, 'square', 0.1, 80)],
  win: [
    tone(523, 0, 0.1, 'square', 0.08),
    tone(659, 0.1, 0.1, 'square', 0.08),
    tone(784, 0.2, 0.22, 'square', 0.1),
  ],
  runWon: [
    tone(523, 0, 0.12, 'square', 0.08),
    tone(659, 0.12, 0.12, 'square', 0.08),
    tone(784, 0.24, 0.12, 'square', 0.08),
    tone(1046, 0.36, 0.5, 'triangle', 0.12),
  ],
  runLost: [
    tone(392, 0, 0.2, 'triangle', 0.1),
    tone(330, 0.2, 0.2, 'triangle', 0.1),
    tone(262, 0.4, 0.5, 'triangle', 0.1, 196),
  ],
  // 전투 밖
  step: [tone(300, 0, 0.05, 'triangle', 0.1, 380), tone(450, 0.06, 0.06, 'triangle', 0.08)],
  cardGain: [tone(587, 0, 0.06, 'triangle', 0.1), tone(880, 0.05, 0.1, 'triangle', 0.09)],
  bits: [tone(988, 0, 0.05, 'square', 0.05), tone(1319, 0.05, 0.12, 'square', 0.05)],
  chip: [
    tone(440, 0, 0.08, 'triangle', 0.1),
    tone(554, 0.07, 0.08, 'triangle', 0.1),
    tone(880, 0.14, 0.2, 'sine', 0.12),
  ],
  upgrade: [tone(330, 0, 0.12, 'square', 0.06, 660), tone(990, 0.12, 0.14, 'triangle', 0.1)],
  // 전투 중 (빠르게 재생에서도 다음 일과 겹치지 않게 짧게)
  turn: [tone(494, 0, 0.06, 'triangle', 0.08), tone(740, 0.06, 0.09, 'triangle', 0.08)],
  accel: [tone(500, 0, 0.07, 'sawtooth', 0.05, 900)],
  debuff: [tone(420, 0, 0.08, 'triangle', 0.1, 210)],
};

/** 일 하나에 맞는 소리 (없으면 null) */
export function soundFor(event: GameEvent): SoundKind | null {
  switch (event.type) {
    case 'cardPlayed':
      return 'card';
    case 'damage':
      if (event.target === 'player') return event.hpLost + event.tempHpLost > 0 ? 'hurt' : 'block';
      return event.hpLost > 0 ? 'hit' : 'block';
    case 'shieldGained':
      return event.target === 'player' ? 'shield' : null;
    case 'healed':
      return event.amount > 0 ? 'heal' : null;
    case 'evolved':
      return getForms().find((f) => f.id === event.formId)?.rampage ? 'rampage' : 'evolve';
    case 'enemyDied':
      return 'enemyDown';
    case 'battleEnded':
      return event.won ? 'win' : null;
    case 'runEnded':
      return event.won ? 'runWon' : 'runLost';
    case 'nodeEntered':
      return 'step';
    case 'hpLost':
      return event.amount > 0 ? 'hurt' : null;
    case 'cardGained':
      // 저주 카드를 받은 것은 보상처럼 들리지 않게
      return getCard(event.defId).type === 'curse' ? 'debuff' : 'cardGain';
    case 'bitsChanged':
      return 'bits';
    case 'chipGained':
      return 'chip';
    case 'cardUpgraded':
      return 'upgrade';
    case 'turnStarted':
      return 'turn';
    case 'accelChanged':
      // 공격하고 0이 된 것은 알리지 않음
      return event.accel > 0 ? 'accel' : null;
    case 'statusApplied':
      return event.status !== 'strength' && event.amount > 0 ? 'debuff' : null;
    default:
      return null;
  }
}

/**
 * 한꺼번에 처리한 일들(연출 끔 등)에서 낼 소리: 종류마다 한 번, 중요한 것 몇 개만 골라 일어난 순서로.
 * 판이 끝났으면 끝 음악 하나만.
 */
export function soundsForBatch(events: readonly GameEvent[], max = 3): SoundKind[] {
  const kinds: SoundKind[] = [];
  for (const e of events) {
    const kind = soundFor(e);
    if (kind && !kinds.includes(kind)) kinds.push(kind);
  }
  const runEnd = kinds.find((k) => k === 'runWon' || k === 'runLost');
  if (runEnd) return [runEnd];
  const chosen = [...kinds].sort((a, b) => rank(a) - rank(b)).slice(0, max);
  return kinds.filter((k) => chosen.includes(k));
}

/** 먼저 고를 소리: 전투 승리가 맨 앞 */
const FIRST: SoundKind[] = ['win', 'rampage', 'evolve', 'chip'];
/** 자리가 남을 때만 낼 소리: 전투 중에 자주 나는 것 */
const LAST: SoundKind[] = ['turn', 'debuff', 'accel'];

function rank(kind: SoundKind): number {
  const first = FIRST.indexOf(kind);
  if (first >= 0) return first;
  return FIRST.length + 1 + LAST.indexOf(kind);
}

/** 재생을 건너뛸 때 낼 소리: 남은 일 가운데 끝을 알리는 것 하나만 */
export function endingSound(events: readonly GameEvent[]): SoundKind | null {
  const [kind] = soundsForBatch(events, 1);
  return kind === 'runWon' || kind === 'runLost' || kind === 'win' ? kind : null;
}

/** 소리의 길이 (초) */
export function soundLength(kind: SoundKind): number {
  return Math.max(...SOUNDS[kind].map((t) => t.at + t.dur));
}

/** 진동: 떨림과 쉼을 번갈아 (ms). 타격과 진화, 쓰러짐에만 */
export const VIBRATIONS: Partial<Record<SoundKind, number[]>> = {
  hit: [12],
  hurt: [30],
  enemyDown: [25],
  evolve: [20, 40, 45],
  rampage: [60, 40, 90],
  runLost: [80],
};

let context: AudioContext | null = null;
let level: SoundLevel = 'high';
let vibrationOn = true;

export function setSoundLevel(value: SoundLevel): void {
  level = value;
}

export function setVibrationEnabled(on: boolean): void {
  vibrationOn = on;
}

/** 이 기기의 브라우저에 진동 기능이 있는지 (iOS Safari 등에는 없음) */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** 진동하기. 꺼져 있거나, 기능이 없거나, 진동이 없는 종류면 아무 일도 없음 */
export function vibrate(kind: SoundKind): void {
  const pattern = VIBRATIONS[kind];
  if (!vibrationOn || !pattern || !canVibrate()) return;
  navigator.vibrate(pattern);
}

/** 일 하나의 소리와 진동 */
export function playFeedback(kind: SoundKind): void {
  playSound(kind);
  vibrate(kind);
}

/** 여러 소리를 겹치지 않게 차례로. 진동은 이어 부르면 앞의 것이 끊기므로 가장 긴 하나만 */
export function playFeedbackBatch(kinds: readonly SoundKind[]): void {
  let delay = 0;
  for (const kind of kinds) {
    playSound(kind, delay);
    delay += soundLength(kind);
  }
  const total = (kind: SoundKind) => (VIBRATIONS[kind] ?? []).reduce((sum, ms) => sum + ms, 0);
  const [longest] = [...kinds].sort((a, b) => total(b) - total(a));
  if (longest) vibrate(longest);
}

/** 앱이 뒤로 가 있거나 화면이 꺼져 있는지. 그동안은 효과음도 배경음악도 멈춤 */
let away = false;

export function setAway(value: boolean): void {
  away = value;
  if (!context) return;
  if (away) void context.suspend();
  else void context.resume();
}

/** 효과음과 배경음악(music.ts)이 함께 쓰는 소리 출력. 없는 환경이면 null */
export function audio(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null;
  try {
    context ??= new window.AudioContext();
    if (context.state === 'suspended' && !away) void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** 소리 내기 (delay초 뒤에). 꺼져 있거나 Web Audio가 없으면 아무 일도 없음 */
export function playSound(kind: SoundKind, delay = 0): void {
  if (level === 'off' || away) return;
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  for (const t of SOUNDS[kind]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = t.wave;
    osc.frequency.setValueAtTime(t.freq, now + t.at);
    if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(t.to, now + t.at + t.dur);
    gain.gain.setValueAtTime(0.0001, now + t.at);
    gain.gain.exponentialRampToValueAtTime(t.gain * LEVEL_GAIN[level], now + t.at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t.at + t.dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + t.at);
    osc.stop(now + t.at + t.dur + 0.02);
  }
}
