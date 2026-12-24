// 필드 도트 그리기 (art/fieldDot.ts): 칸 시트를 상자 바닥 가운데에 발을 맞춰 세우고, 도트가 고르게 보이게 정수 배율로 그립니다.
// 움직이지 않는 그림(손패 카드·아이콘·도감)은 재생 상태를 구독하지 않고 idle 첫 칸만 그립니다.
// animate면 idle을 반복하고(칸이 바뀔 때만 깨어남), who가 있으면(전투 칸) 재생 중인 일에 맞춰
// 공격·피격 동작을 틀고, 전투 시작에는 달리기 동작으로 들어옵니다. 움직임 줄이기 설정이면 idle 첫 칸만 그립니다.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Who } from '../../core/index';
import {
  attackStrikeMs,
  cueFor,
  dotScale,
  frameAt,
  msToNextFrame,
  type FieldDotSheet,
  type FieldDotTag,
} from '../art/fieldDot';
import { useBattleIntro } from '../battleIntro';
import { playbackRate } from '../playback';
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

/** 한 번 트는 동작: start(performance.now 기준)부터 rate배 빠르기로. start가 아직 안 왔으면 idle */
interface Clip {
  tag: FieldDotTag;
  start: number;
  rate: number;
}

const IDLE: Clip = { tag: 'idle', start: 0, rate: 1 };
/** 칸 바뀜이 이보다 잦아도 이 간격보다 자주 깨어나지 않음 (ms) */
const MIN_WAKE = 16;

/** 이 디지몬(who)에게 온 동작 신호의 열쇠. 상관없는 일에는 null이라 다시 그리지 않음 */
function useCueKey(who: Who | undefined): string | null {
  return useGame((s) => {
    if (who === undefined || !s.current) return null;
    const cue = cueFor(s.current, who);
    return cue ? `${s.current.seq}:${cue.kind}` : null;
  });
}

/** 지금 보여 줄 칸: idle 반복 + 공격·피격 신호 때 그 동작 한 번 + 전투 시작의 달리기 */
function useFrame(sheet: FieldDotSheet, who: Who | undefined): number {
  const [frame, setFrame] = useState(() => frameAt(sheet, 'idle', 0, true).frame);
  const clip = useRef<Clip>(IDLE);
  const wake = useRef<() => void>(() => {});
  const intro = useBattleIntro((s) => s.running) && who !== undefined;
  const introRef = useRef(intro);
  const cueKey = useCueKey(who);
  // 재생 중인지 (건너뛰면 미리 잡아 둔 공격을 지움)
  const playing = useGame((s) => s.current !== null) && who !== undefined;
  // 신호를 받을 때의 시트 (진화로 시트가 바뀌어도 같은 신호를 다시 틀지 않게 effect 의존성에서 뺌)
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;

  // 신호: 같은 일(seq)에는 한 번만
  useEffect(() => {
    const sheet = sheetRef.current;
    if (cueKey === null || who === undefined) return;
    const cue = cueFor(useGame.getState().current, who);
    if (!cue) return;
    const now = performance.now();
    const rate = playbackRate(useGame.getState().speed);
    const strike = attackStrikeMs(sheet) / rate;
    const c = clip.current;
    if (cue.kind === 'windup') {
      // 타격 칸이 첫 피해가 뜨는 순간(leadMs 뒤)에 나오게
      if (sheet.tags.attack)
        clip.current = { tag: 'attack', start: now + cue.leadMs - strike, rate };
    } else if (cue.kind === 'attack') {
      // 이미 공격 동작 중이면(미리 시작했거나 여러 번 때림) 끊지 않고 이어 감
      const playing =
        c.tag === 'attack' && !frameAt(sheet, 'attack', (now - c.start) * c.rate, false).done;
      if (!playing && sheet.tags.attack)
        clip.current = { tag: 'attack', start: now - strike, rate };
    } else if (sheet.tags.hit) {
      clip.current = { tag: 'hit', start: now, rate };
    }
    wake.current();
  }, [cueKey, who]);

  // 재생을 건너뛰었거나 끝났는데 아직 시작하지 않은 공격(피해가 오지 않음)은 지움
  useEffect(() => {
    if (playing) return;
    if (clip.current.tag !== 'idle' && clip.current.start > performance.now()) {
      clip.current = IDLE;
      wake.current();
    }
  }, [playing]);

  useEffect(() => {
    introRef.current = intro;
    wake.current();
  }, [intro]);

  useEffect(() => {
    if (reducedMotion()) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const idleStart = performance.now() - Math.random() * 1000; // 여럿이 같은 박자로 숨쉬지 않게
    clip.current = IDLE; // 시트가 바뀌면(진화) 하던 동작은 버림: 칸 번호가 다른 시트 기준
    const tick = () => {
      timer = null;
      const now = performance.now();
      let f: number;
      let wait: number;
      const c = clip.current;
      const idleT = now - idleStart;
      if (introRef.current && sheet.tags.run) {
        f = frameAt(sheet, 'run', idleT, true).frame;
        wait = msToNextFrame(sheet, 'run', idleT, true);
      } else if (c.tag !== 'idle' && now >= c.start) {
        const t = (now - c.start) * c.rate;
        const r = frameAt(sheet, c.tag, t, false);
        if (r.done) {
          clip.current = IDLE;
          f = frameAt(sheet, 'idle', idleT, true).frame;
          wait = msToNextFrame(sheet, 'idle', idleT, true);
        } else {
          f = r.frame;
          wait = msToNextFrame(sheet, c.tag, t, false) / c.rate;
        }
      } else {
        f = frameAt(sheet, 'idle', idleT, true).frame;
        wait = msToNextFrame(sheet, 'idle', idleT, true);
        // 미리 잡아 둔 공격 동작이 시작할 때 깨어남
        if (c.tag !== 'idle') wait = Math.min(wait, c.start - now);
      }
      setFrame((old) => (old === f ? old : f));
      if (Number.isFinite(wait)) timer = setTimeout(tick, Math.max(MIN_WAKE, wait));
    };
    wake.current = () => {
      if (timer !== null) clearTimeout(timer);
      tick();
    };
    tick();
    return () => {
      if (timer !== null) clearTimeout(timer);
      wake.current = () => {};
    };
  }, [sheet]);

  return frame;
}

interface SpriteProps {
  sheet: FieldDotSheet;
  className: string;
  label: string;
  /** 상자 높이 대비 몸 키 (spriteScale). 1이면 상자에 맞춤 */
  heightFrac?: number;
  /** 1 = 오른쪽을 봄(시트 그대로), -1 = 왼쪽 */
  face?: 1 | -1;
}

/** 칸 하나를 그림 (움직임 없음) */
function DotFrame({
  sheet,
  className,
  label,
  heightFrac = 1,
  face = 1,
  frame,
}: SpriteProps & { frame: number }) {
  const box = useRef<HTMLDivElement>(null);
  const { w, h } = useBoxSize(box);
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

function AnimatedFieldDot(props: SpriteProps & { who?: Who }) {
  const frame = useFrame(props.sheet, props.who);
  return <DotFrame {...props} frame={frame} />;
}

/** 손패 카드처럼 부모가 자주 다시 그려도 받은 값이 같으면 다시 그리지 않음 (시트는 모듈의 같은 객체) */
export const FieldDotSprite = memo(function FieldDotSprite({
  animate = false,
  who,
  ...props
}: SpriteProps & {
  /** idle 반복 (전투 칸, 큰 주인공 그림). 아니면 재생 상태를 구독하지 않는 멈춘 그림 */
  animate?: boolean;
  /** 공격·피격·달려 들어오기 신호를 받을 쪽 (파트너 'player', 적은 위치 번호) */
  who?: Who;
}) {
  if (animate) return <AnimatedFieldDot {...props} who={who} />;
  return <DotFrame {...props} frame={frameAt(props.sheet, 'idle', 0, true).frame} />;
});
