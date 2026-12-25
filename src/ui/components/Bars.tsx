import type { Statuses } from '../../core/index';
import { STATUS_LABEL } from './labels';

/** HP 막대. 실드·임시 HP는 옆에 숫자로 */
export function HpBar({
  hp,
  maxHp,
  shield = 0,
  tempHp = 0,
  compact = false,
}: {
  hp: number;
  maxHp: number;
  shield?: number;
  tempHp?: number;
  /** 숫자를 막대 안에 넣어 한 줄로 */
  compact?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  if (compact) {
    return (
      <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-700">
        <div className="h-full bg-rose-600" style={{ width: `${pct}%` }} />
        <span className="absolute inset-0 flex items-center justify-center gap-1 text-[11px] leading-none font-bold whitespace-nowrap text-white [text-shadow:0_1px_1px_#000,0_0_2px_#000]">
          {Math.max(0, hp)}/{maxHp}
          {shield > 0 && <span className="text-shield">🛡{shield}</span>}
        </span>
      </div>
    );
  }
  return (
    <div className="w-full">
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-700">
        <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-1 text-xs leading-tight">
        <span className="rounded bg-slate-950/75 px-1">
          {Math.max(0, hp)}/{maxHp}
        </span>
        <span className="flex gap-1">
          {tempHp > 0 && <span className="text-temp-hp">+{tempHp}</span>}
          {shield > 0 && <span className="text-shield">🛡{shield}</span>}
        </span>
      </div>
    </div>
  );
}

/** 상태 효과 표시 (0인 것은 숨김). accel은 적만 */
export function StatusRow({
  statuses,
  accel = 0,
  compact = false,
}: {
  statuses: Statuses;
  accel?: number;
  /** 이름을 첫 글자로 줄여 한 줄에 (뜻은 정보 창에) */
  compact?: boolean;
}) {
  const label = (name: string, n: number) => (compact ? `${name[0]}${n}` : `${name} ${n}`);
  const items = (Object.keys(statuses) as (keyof Statuses)[])
    .filter((k) => statuses[k] !== 0)
    .map((k) => label(STATUS_LABEL[k], statuses[k]));
  if (accel > 0) items.push(label('가속', accel));
  const height = compact ? 'h-3.5' : 'h-4';
  if (items.length === 0) return <div className={height} />;
  return (
    <div
      className={`flex justify-center gap-1 text-amber-200 ${height} ${
        compact
          ? 'text-[11px] leading-[14px] whitespace-nowrap [text-shadow:0_1px_0_#000]'
          : 'flex-wrap text-xs leading-4'
      }`}
    >
      {items.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  );
}
