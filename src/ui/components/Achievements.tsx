// 업적 (02 20.3): 목록 창과 달성 알림. 프로필만 읽습니다.
import { useEffect } from 'react';
import {
  achievementProgress,
  describeAchievement,
  type AchievementCondition,
  type AchievementDef,
} from '../../core/index';
import { getAchievement, getAchievements, getCosmeticOf } from '../../data/index';
import { useGame, useIsPlaying } from '../store';
import { CosmeticPicker } from './Cosmetics';

/** 업적의 보상 글 (02 20.4) */
function rewardText(id: string): string {
  const { kind, name } = getCosmeticOf(id);
  return `${kind === 'cardBack' ? '카드 뒷면' : '칭호'}: ${name}`;
}

const GROUPS = ['승리', '패시브 달인', '전투 솜씨', '특별한 판', '디지털 해저드', '수집'] as const;

const GROUP_OF: Record<AchievementCondition['kind'], (typeof GROUPS)[number]> = {
  win: '승리',
  heat: '패시브 달인',
  chain: '패시브 달인',
  shield: '패시브 달인',
  weakHit: '패시브 달인',
  debtHit: '패시브 달인',
  guards: '패시브 달인',
  bossTurns: '전투 솜씨',
  unhurt: '전투 솜씨',
  runGoals: '전투 솜씨',
  turnKills: '전투 솜씨',
  smallDeck: '특별한 판',
  shopNoSpend: '특별한 판',
  runElites: '특별한 판',
  mutantWin: '특별한 판',
  hazard: '디지털 해저드',
  codex: '수집',
};

/** 배지 (직접 그림): 파란 카드 모양 안의 별. 못 얻었으면 회색 */
function Badge({ done }: { done: boolean }) {
  return (
    <svg viewBox="0 0 24 30" className="h-8 w-6 shrink-0" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="22"
        height="28"
        rx="3"
        fill={done ? '#0284c7' : '#1e293b'}
        stroke={done ? '#fcd34d' : '#475569'}
        strokeWidth="2"
      />
      <path
        d="M12 7 L14 13 L20 13 L15 17 L17 23 L12 19 L7 23 L9 17 L4 13 L10 13 Z"
        fill={done ? '#fcd34d' : '#475569'}
      />
    </svg>
  );
}

export function AchievementsContent() {
  const profile = useGame((s) => s.profile);
  const all = getAchievements();
  const done = new Set(profile.achievements);
  return (
    <div className="text-sm break-keep" data-testid="achievements">
      <p className="mb-3 text-slate-300">
        달성 <b className="text-amber-300">{all.filter((a) => done.has(a.id)).length}</b> /{' '}
        {all.length}
      </p>
      <CosmeticPicker />
      {GROUPS.map((group) => (
        <section key={group} className="mb-4">
          <p className="mb-2 text-slate-400">{group}</p>
          <ul className="space-y-1">
            {all
              .filter((a) => GROUP_OF[a.condition.kind] === group)
              .map((a) => (
                <Row key={a.id} def={a} done={done.has(a.id)} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Row({ def, done }: { def: AchievementDef; done: boolean }) {
  const profile = useGame((s) => s.profile);
  const progress = done ? null : achievementProgress(profile, def.id);
  return (
    <li
      className="flex items-center gap-3 rounded bg-slate-800 px-3 py-2"
      data-achievement={def.id}
      data-done={done}
    >
      <Badge done={done} />
      <span className="min-w-0 flex-1">
        <b className={`block ${done ? 'text-amber-200' : 'text-slate-300'}`}>{def.name}</b>
        <span className="block text-xs text-slate-400">{describeAchievement(def.id)}</span>
        <span className="block text-xs text-sky-300/80">{rewardText(def.id)}</span>
      </span>
      <span className={`shrink-0 text-xs ${done ? 'text-amber-300' : 'text-slate-500'}`}>
        {done ? '달성' : progress ? `${progress.now} / ${progress.goal}` : '아직'}
      </span>
    </li>
  );
}

const TOAST_MS = 3500;

/** 새 업적 알림: 재생이 끝난 뒤 하나씩. 누르기를 막지 않음 */
export function AchievementToast() {
  const id = useGame((s) => s.newAchievements[0]);
  const waiting = useGame((s) => s.newAchievements.length);
  const dismiss = useGame((s) => s.dismissAchievement);
  const playing = useIsPlaying();
  const show = id !== undefined && !playing;
  // waiting: 하나를 치우고 다음 것이 보일 때 시간을 새로 잼
  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(dismiss, TOAST_MS);
    return () => clearTimeout(timer);
  }, [show, id, waiting, dismiss]);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-[80] flex justify-center px-4"
    >
      {show && (
        <div
          className="flex max-w-full items-center gap-3 rounded-xl border border-amber-300 bg-slate-950/95 px-4 py-2 text-sm shadow-lg"
          data-testid="achievement-toast"
        >
          <Badge done />
          <span className="min-w-0">
            <span className="block text-xs text-amber-300">업적 달성</span>
            <b className="block text-white">{getAchievement(id).name}</b>
            <span className="block text-xs text-sky-200">{rewardText(id)}</span>
          </span>
        </div>
      )}
    </div>
  );
}
