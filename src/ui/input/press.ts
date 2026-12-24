// 짧게 누르기와 길게 누르기를 나눔 (적 칸: 짧게는 대상 고르기, 길게는 정보 창)
import { useEffect, useRef } from 'react';
import { DRAG_THRESHOLD, LONG_PRESS_MS } from './drag';

export interface PressHandlers {
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onPointerLeave: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onClick: (e: React.MouseEvent) => void;
}

/**
 * 그 click을 짧은 누르기로 볼지. 길게 누르려던 것이 카드 내기가 되지 않게,
 * 오래 누른 것(흔들려 정보 창이 안 열린 것도)과 누르기 시작을 못 본 것(입력 잠금 중에 누름)은 뺌.
 * detail이 0이면 키보드(Enter)라 누르기 시작이 없어도 됨
 */
export function isTap(click: { detail: number; timeStamp: number }, downAt: number | null) {
  if (click.detail === 0) return true;
  return downAt !== null && click.timeStamp - downAt < LONG_PRESS_MS;
}

/** onTap은 click으로 받아 키보드로도 됨 */
export function usePress(
  onTap?: (e: React.MouseEvent) => void,
  onLongPress?: () => void,
): PressHandlers {
  const handlers = useRef({ onTap, onLongPress });
  handlers.current = { onTap, onLongPress };
  const timer = useRef<number | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const downAt = useRef<number | null>(null);

  const stop = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  return {
    onPointerDown: (e) => {
      stop();
      downAt.current = null;
      if (!e.isPrimary || (e.button !== 0 && e.pointerType === 'mouse')) return;
      start.current = { x: e.clientX, y: e.clientY };
      downAt.current = e.timeStamp;
      timer.current = window.setTimeout(() => {
        timer.current = null;
        handlers.current.onLongPress?.();
      }, LONG_PRESS_MS);
    },
    onPointerMove: (e) => {
      const moved = Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y);
      if (moved > DRAG_THRESHOLD) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    // 안드로이드에서 그림을 길게 누르면 뜨는 메뉴를 막음
    onContextMenu: (e) => e.preventDefault(),
    onClick: (e) => {
      const tap = isTap(e, downAt.current);
      downAt.current = null;
      if (tap) handlers.current.onTap?.(e);
    },
  };
}
