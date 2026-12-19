// 도트 그림을 이름으로 꺼내 그리는 부품 (04 7절). 그림이 없으면 자리표시(속성 색 상자)로.
import type { NodeType, TamerId, Who } from '../../core/index';
import { getChip, getEnemy, getFormById, getTamer } from '../../data/index';
import { CHIP_ART, ENEMY_ART, FORM_ART, NODE_ART, TAMER_ART } from '../art/index';
import { ATTRIBUTE_BG } from './labels';
import type { PixelArt } from '../art/types';
import { PixelArtView } from './PixelArtView';
import { useSpritePack } from '../spritePack';
import { OFFICIAL_SPRITE } from '../art/official';
import { spriteHeightFrac } from '../art/spriteScale';
import { FIELD_DOT, fieldDotHeightFrac, type FieldDotSheet } from '../art/fieldDot';
import { FieldDotSprite } from './FieldDotSprite';

/** 그림 파일 도트 (도트 팩·원작 도트): 칸에 맞추되 비율 유지, 바닥에 붙임, 도트가 흐려지지 않게.
 *  heightFrac < 1 이면 칸 높이의 그만큼만 쓰고 바닥 가운데에 세움 (디지몬별 크기) */
function SpriteImage({
  url,
  className,
  label,
  heightFrac = 1,
}: {
  url: string;
  className: string;
  label: string;
  heightFrac?: number;
}) {
  const img = (
    <img
      src={url}
      alt={label}
      draggable={false}
      className={`object-contain object-bottom [image-rendering:pixelated] ${heightFrac < 1 ? 'w-full' : className}`}
      style={heightFrac < 1 ? { height: `${heightFrac * 100}%` } : undefined}
    />
  );
  if (heightFrac >= 1) return img;
  return <div className={`flex items-end justify-center ${className}`}>{img}</div>;
}

/** 필드 도트 시트 (도트 팩이 그 디지몬을 바꿨으면 null). 전투 칸의 CSS 숨쉬기를 끌지 정할 때도 씀 */
export function useFieldDot(id: string): FieldDotSheet | null {
  const packUrl = useSpritePack((s) => s.urls[id]);
  return packUrl ? null : (FIELD_DOT[id] ?? null);
}

type SpriteSource =
  | { kind: 'image'; url: string; heightFrac: number }
  | { kind: 'dot'; sheet: FieldDotSheet; heightFrac: number };

/** 내 기기 도트 팩 → 필드 도트(서바이버 방식) → 원작 렌더 도트. scaled면 디지몬별 크기(전투·진화 화면) */
function useSpriteSource(id: string, scaled: boolean): SpriteSource | null {
  const packUrl = useSpritePack((s) => s.urls[id]);
  if (packUrl) return { kind: 'image', url: packUrl, heightFrac: 1 };
  // 필드 도트는 모두 같은 도트 크기 (DS 도트의 원래 키가 크기 차이), 렌더 도트는 spriteScale
  const dot = FIELD_DOT[id];
  if (dot) return { kind: 'dot', sheet: dot, heightFrac: scaled ? fieldDotHeightFrac(dot) : 1 };
  const official = OFFICIAL_SPRITE[id];
  return official
    ? { kind: 'image', url: official, heightFrac: scaled ? spriteHeightFrac(id) : 1 }
    : null;
}

/** 그림 파일 또는 필드 도트. 필드 도트는 전투 칸(scaled)과 큰 주인공 그림(breathe)에서만 움직임 */
function SourceView({
  src,
  className,
  label,
  scaled,
  breathe = false,
  who,
  face,
}: {
  src: SpriteSource;
  className: string;
  label: string;
  scaled: boolean;
  /** 필드 도트면 idle을 반복 (재생 신호는 받지 않음) */
  breathe?: boolean;
  who?: Who;
  face: 1 | -1;
}) {
  if (src.kind === 'image')
    return (
      <SpriteImage url={src.url} heightFrac={src.heightFrac} className={className} label={label} />
    );
  return (
    <FieldDotSprite
      sheet={src.sheet}
      heightFrac={src.heightFrac}
      className={className}
      label={label}
      animate={scaled || breathe}
      who={who}
      face={face}
    />
  );
}

function Placeholder({
  name,
  attributeBg,
  className,
}: {
  name: string;
  attributeBg: string;
  className: string;
}) {
  return (
    <div
      className={`flex items-center justify-center rounded-lg ${attributeBg} p-1 text-center text-[10px] font-bold text-white ${className}`}
    >
      {name}
    </div>
  );
}

export function FormSprite({
  formId,
  className = 'h-16 w-16',
  scaled = false,
  decorative = false,
  breathe = false,
  who,
}: {
  formId: string;
  /** 숨쉬기 (제목·막 클리어·엔딩 같은 큰 주인공 그림, 필드 도트만) */
  breathe?: boolean;
  className?: string;
  /** 장식 그림(카드 그림 창 등): 화면 읽기 프로그램이 이름을 읽지 않게 */
  decorative?: boolean;
  /** 디지몬별 크기로 그림 (전투·진화 화면). 도감·아이콘은 칸을 채움 */
  scaled?: boolean;
  /** 전투에서 공격·피격 동작 신호를 받을 쪽 (필드 도트만) */
  who?: Who;
}) {
  const art = FORM_ART[formId];
  const form = getFormById(formId);
  const src = useSpriteSource(formId, scaled);
  const label = decorative ? '' : form.name;
  if (src)
    return (
      <SourceView
        src={src}
        className={className}
        label={label}
        scaled={scaled}
        breathe={breathe}
        who={who}
        face={1}
      />
    );
  if (!art)
    return (
      <Placeholder
        name={form.name}
        attributeBg={ATTRIBUTE_BG[form.attribute]}
        className={className}
      />
    );
  return <PixelArtView art={art} className={className} label={label} />;
}

export function EnemySprite({
  enemyId,
  className = 'h-16 w-16',
  scaled = false,
  decorative = false,
  who,
}: {
  enemyId: string;
  className?: string;
  /** 이름을 숨길 그림(도감의 안 만난 적): 화면 읽기 프로그램이 이름을 읽지 않게 */
  decorative?: boolean;
  /** 디지몬별 크기로 그림 (전투 화면). 도감은 칸을 채움 */
  scaled?: boolean;
  /** 전투에서 공격·피격 동작 신호를 받을 쪽 (적 위치 번호, 필드 도트만) */
  who?: Who;
}) {
  const art = ENEMY_ART[enemyId];
  const enemy = getEnemy(enemyId);
  const label = decorative ? '' : enemy.name;
  const src = useSpriteSource(enemyId, scaled);
  // 필드 도트 시트는 오른쪽을 보므로 적은 뒤집어 파트너 쪽(왼쪽)을 보게
  if (src)
    return (
      <SourceView
        src={src}
        className={className}
        label={label}
        scaled={scaled}
        who={who}
        face={-1}
      />
    );
  if (!art)
    return (
      <Placeholder
        name={enemy.name}
        attributeBg={ATTRIBUTE_BG[enemy.attribute]}
        className={className}
      />
    );
  if (scaled) {
    // 직접 그린 도트(원작 그림이 없는 디 리퍼 요원)도 디지몬별 크기로
    const frac = spriteHeightFrac(enemyId);
    return (
      <div className={`flex items-end justify-center ${className}`}>
        <div className="w-full" style={{ height: `${frac * 100}%` }}>
          <PixelArtView art={art} className="h-full w-full" label={label} />
        </div>
      </div>
    );
  }
  return <PixelArtView art={art} className={className} label={label} />;
}

export function TamerFace({
  tamerId,
  className = 'h-8 w-8',
}: {
  tamerId: TamerId;
  className?: string;
}) {
  const art = TAMER_ART[tamerId];
  if (!art) return null;
  return <PixelArtView art={art} className={className} label={getTamer(tamerId).name} />;
}

export function ChipIcon({
  chipId,
  className = 'inline-block h-4 w-4',
}: {
  chipId: string;
  className?: string;
}) {
  const art = CHIP_ART[chipId];
  if (!art) return null;
  return <PixelArtView art={art} className={className} label={getChip(chipId).name} />;
}

export function NodeIcon({ type, className = 'h-6 w-6' }: { type: NodeType; className?: string }) {
  return <PixelArtView art={NODE_ART[type]} className={className} />;
}

/** 바닥 그림자 (24칸 폭, 납작한 타원). 그림 뒤, 발밑에 깔림 */
const GROUND_SHADOW: PixelArt = {
  palette: { s: 'rgba(0, 0, 0, 0.45)' },
  rows: ['.......ssssssssss.......', '....ssssssssssssssss....', '.......ssssssssss.......'],
};

/**
 * 전투용 도트: 발밑 그림자 + 숨쉬기(1칸씩 오르내림, 04 V2).
 * phase로 박자를 어긋나게 해 여럿이 함께 움직이지 않게 합니다.
 */
export function BattleSprite({
  children,
  className,
  phase = 0,
  bob = true,
}: {
  children: React.ReactNode;
  className: string;
  phase?: number;
  /** false면 CSS 숨쉬기를 끔 (필드 도트는 시트에 숨쉬기 칸이 있음). 피격 번쩍임이 찾는 spr-idle 층은 그대로 */
  bob?: boolean;
}) {
  return (
    <span className={`relative block ${className}`}>
      <PixelArtView art={GROUND_SHADOW} className="absolute inset-x-0 bottom-0 w-full" />
      <span
        className={`spr-idle absolute inset-0 block ${bob ? '' : 'spr-still'}`}
        style={{ animationDelay: `${-phase * 0.37}s` }}
      >
        {children}
      </span>
    </span>
  );
}
