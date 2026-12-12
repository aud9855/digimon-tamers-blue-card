// 필드 도트 그리기 (art/fieldDot.ts): 칸 시트를 상자 바닥 가운데에 발을 맞춰 세우고, 도트가 고르게 보이게 정수 배율로 그립니다.
// animate면 idle을 반복하고, 재생 중인 일(store.current)이 이 디지몬(who)의 공격·피격이면 그 동작을 한 번 틀고 idle로 돌아옵니다.
// 움직임 줄이기 설정이면 idle 첫 칸만 그립니다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Who } from '../../core/index';
import { cueFor, dotScale, frameAt, type FieldDotSheet, type FieldDotTag } from '../art/fieldDot';
import { useGame } from '../store';

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** 상자 크기 (CSS px) */
function useBoxSize(ref: React.RefObject<HTMLElement | null>): { w: number; h: number } {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/** 지금 보여 줄 칸: idle 반복 + 공격·피격 신호 때 그 동작 한 번 */
function useFrame(sheet: FieldDotSheet, animate: boolean, who: Who | undefined): number {
  const current = useGame((s) => s.current);
  const [frame, setFrame] = useState(() => frameAt(sheet, 'idle', 0, true).frame);
  const clip = useRef<{ tag: FieldDotTag; start: number }>({ tag: 'idle', start: 0 });

  // 신호: 같은 일(seq)에는 한 번만
  const seq = current?.seq;
  useEffect(() => {
    if (!animate || who === undefined) return;
    const cue = cueFor(current?.event, who);
    if (cue && sheet.tags[cue]) clip.current = { tag: cue, start: performance.now() };
  }, [seq, current, animate, who, sheet]);

  useEffect(() => {
    if (!animate || reducedMotion()) return;
    let raf = 0;
    const idleStart = performance.now() - Math.random() * 1000; // 여럿이 같은 박자로 숨쉬지 않게
    const tick = (now: number) => {
      const c = clip.current;
      let f: number;
      if (c.tag === 'idle') {
        f = frameAt(sheet, 'idle', now - idleStart, true).frame;
      } else {
        const r = frameAt(sheet, c.tag, now - c.start, false);
        f = r.frame;
        if (r.done && now - c.start > 0) clip.current = { tag: 'idle', start: now };
      }
      setFrame((old) => (old === f ? old : f));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animate, sheet]);

  return frame;
}

export function FieldDotSprite({
  sheet,
  className,
  label,
  heightFrac = 1,
  animate = false,
  who,
  face = 1,
}: {
  sheet: FieldDotSheet;
  className: string;
  label: string;
  /** 상자 높이 대비 몸 키 (spriteScale). 1이면 상자에 맞춤 */
  heightFrac?: number;
  /** idle 반복과 공격·피격 동작 (전투 화면) */
  animate?: boolean;
  /** 공격·피격 신호를 받을 쪽 (파트너 'player', 적은 위치 번호) */
  who?: Who;
  /** 1 = 오른쪽을 봄(시트 그대로), -1 = 왼쪽 */
  face?: 1 | -1;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { w, h } = useBoxSize(box);
  const frame = useFrame(sheet, animate, who);
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const s = w > 0 && h > 0 ? dotScale(sheet.body, w, h, heightFrac, dpr) : 0;
  const frames = sheet.frames.length;
  return (
    <div
      ref={box}
      className={`relative ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      {s > 0 ? (
        <div
          className="absolute [image-rendering:pixelated]"
          style={{
            left: w / 2 - sheet.body.cx * s,
            top: h - sheet.body.feet * s,
            width: sheet.w * s,
            height: sheet.h * s,
            backgroundImage: `url(${sheet.url})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${sheet.w * frames * s}px ${sheet.h * s}px`,
            backgroundPosition: `${-frame * sheet.w * s}px 0`,
            transform: face === -1 ? 'scaleX(-1)' : undefined,
            transformOrigin: `${sheet.body.cx * s}px 0`,
          }}
        />
      ) : null}
    </div>
  );
}
