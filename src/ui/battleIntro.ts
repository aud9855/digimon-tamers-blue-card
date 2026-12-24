// 전투 시작 연출 (04 V2): 파트너와 적이 양옆에서 달려 들어옴. 화면을 누르면 건너뜀.
// 규칙과 상관없는 화면 상태라 store와 따로 둡니다. 움직임 줄이기·연출 끔이면 하지 않습니다.
import { create } from 'zustand';
import { playbackRate, type PlaybackSpeed } from './playback';

/** 보통 속도에서 달려 들어오는 시간 (ms) */
export const INTRO_MS = 600;

interface BattleIntro {
  /** 달려 들어오는 중 */
  running: boolean;
  /** 이번 연출의 길이 (ms, CSS 애니메이션 길이) */
  ms: number;
}

export const useBattleIntro = create<BattleIntro>(() => ({ running: false, ms: INTRO_MS }));

let timer: ReturnType<typeof setTimeout> | null = null;

function clear() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** 연출 길이: 연출 끔이거나 움직임 줄이기면 0 (하지 않음), 빠르게면 짧게 */
export function introMs(speed: PlaybackSpeed, reduced: boolean): number {
  if (speed === 'off' || reduced) return 0;
  return Math.round(INTRO_MS / playbackRate(speed));
}

export function startBattleIntro(speed: PlaybackSpeed): void {
  clear();
  const ms = introMs(speed, reducedMotion());
  if (ms <= 0) {
    useBattleIntro.setState({ running: false });
    return;
  }
  useBattleIntro.setState({ running: true, ms });
  timer = setTimeout(() => {
    timer = null;
    useBattleIntro.setState({ running: false });
  }, ms);
}

/** 건너뛰기 (화면을 누름, 전투 화면을 떠남) */
export function stopBattleIntro(): void {
  clear();
  if (useBattleIntro.getState().running) useBattleIntro.setState({ running: false });
}
