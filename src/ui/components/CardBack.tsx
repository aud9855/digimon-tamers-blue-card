// 카드 뒷면 (02 20.4). 모두 직접 그린 도형입니다.
import { useId } from 'react';
import { chosenCosmetic } from '../../core/index';
import { useGame } from '../store';

interface Look {
  /** 바탕색: 밝은 쪽 → 어두운 쪽 */
  from: string;
  to: string;
  /** 가운데 무늬 (40 × 52 칸 안의 path) */
  mark: string;
  /** 무늬를 채우지 않고 선으로 그림 */
  line?: true;
}

const DEFAULT_LOOK: Look = {
  from: '#7dd3fc',
  to: '#0c4a6e',
  mark: 'M20 16 L24 26 L34 26 L26 32 L29 42 L20 36 L11 42 L14 32 L6 26 L16 26 Z',
};

/** 꾸미기 id → 모양. 데이터에 있는 카드 뒷면은 모두 여기 있어야 함 (tests/ui/cosmetics.test.tsx) */
export const CARD_BACK_LOOKS: Record<string, Look> = {
  back_takato: {
    from: '#fb923c',
    to: '#7f1d1d',
    mark: 'M20 14 C24 21 31 25 30 34 C29 40 25 43 20 43 C15 43 11 40 10 34 C10 30 12 28 14 25 C15 28 16 29 18 29 C17 24 18 19 20 14 Z',
  },
  back_rika: {
    from: '#93c5fd',
    to: '#312e81',
    mark: 'M20 15 L25 25 L20 35 L15 25 Z M10 30 L13 36 L10 42 L7 36 Z M30 30 L33 36 L30 42 L27 36 Z',
  },
  back_henry: {
    from: '#86efac',
    to: '#14532d',
    mark: 'M20 15 L32 19 L32 29 C32 36 27 41 20 44 C13 41 8 36 8 29 L8 19 Z',
  },
  back_ai_mako: {
    from: '#c084fc',
    to: '#3b0764',
    mark: 'M20 19 A10 10 0 1 1 19.9 19 M20 14 V24 M20 34 V44 M5 29 H15 M25 29 H35',
    line: true,
  },
  back_ryo: {
    from: '#fde047',
    to: '#713f12',
    mark: 'M23 13 L10 31 L18 31 L15 45 L30 25 L21 25 Z',
  },
  back_jeri: {
    from: '#fdba74',
    to: '#78350f',
    mark: 'M12 16 C9 26 10 35 14 43 M20 14 C17 25 18 35 21 45 M28 16 C25 26 26 35 29 42',
    line: true,
  },
  back_hazard: {
    from: '#f43f5e',
    to: '#18181b',
    mark: 'M20 15 L34 41 L6 41 Z M20 24 V32 M20 35.5 V37',
    line: true,
  },
  back_forms: {
    from: '#5eead4',
    to: '#134e4a',
    mark: 'M20 44 V32 M20 32 L10 24 V15 M20 32 L30 24 V15 M20 32 V15',
    line: true,
  },
};

/** 카드 뒷면 그림. backId가 null이면 기본 파란 카드 */
export function CardBack({ backId, className }: { backId: string | null; className?: string }) {
  const gradient = useId();
  const look = (backId !== null && CARD_BACK_LOOKS[backId]) || DEFAULT_LOOK;
  return (
    <svg
      viewBox="0 0 40 52"
      className={className}
      data-card-back={backId ?? 'default'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={look.from} />
          <stop offset="1" stopColor={look.to} />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="36"
        height="48"
        rx="4"
        fill={`url(#${gradient})`}
        stroke="#e0f2fe"
        strokeWidth="2"
      />
      <rect x="6" y="7" width="28" height="4" rx="1" fill="#e0f2fe" opacity="0.7" />
      <path
        d={look.mark}
        fill={look.line ? 'none' : '#f0f9ff'}
        stroke={look.line ? '#f0f9ff' : 'none'}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />
    </svg>
  );
}

/** 지금 고른 카드 뒷면 */
export function ChosenCardBack({ className }: { className?: string }) {
  const backId = useGame((s) => chosenCosmetic(s.profile, 'cardBack')?.id ?? null);
  return <CardBack backId={backId} className={className} />;
}

/** 지금 고른 칭호. 없으면 아무것도 그리지 않음 */
export function ChosenTitle({ className = '' }: { className?: string }) {
  const name = useGame((s) => chosenCosmetic(s.profile, 'title')?.name ?? null);
  if (name === null) return null;
  return (
    <span
      data-testid="chosen-title"
      className={`rounded-full border border-amber-400/70 bg-amber-950/60 px-2.5 py-0.5 text-xs font-bold text-amber-200 ${className}`}
    >
      {name}
    </span>
  );
}
