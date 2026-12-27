// 오늘의 판 (02 23절): 제목 화면의 시작 칸과 결과 화면의 알림
import { useEffect, useState } from 'react';
import { dailyRun } from '../../core/index';
import { getTamer } from '../../data/index';
import { dailyStreak, dayLabel, dayOf } from '../daily';
import { useGame } from '../store';
import { TamerFace } from './Sprites';

/** 오늘의 날 수. 켜 둔 채 자정을 넘기거나 앱으로 돌아오면 바뀜 */
function useToday(): number {
  const [today, setToday] = useState(() => dayOf(new Date()));
  useEffect(() => {
    const update = () => setToday(dayOf(new Date()));
    const timer = setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return today;
}

export function DailyCard() {
  const results = useGame((s) => s.daily);
  const startDaily = useGame((s) => s.startDaily);
  const today = useToday();
  const { tamerId } = dailyRun(today);
  const done = results.find((r) => r.day === today);
  const streak = dailyStreak(results, today);
  return (
    <div className="ui-panel p-3 text-left" data-testid="daily">
      <div className="flex items-center gap-3">
        <TamerFace tamerId={tamerId} className="h-10 w-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <b className="text-amber-200">오늘의 판</b>
            <span className="text-xs text-slate-400">{dayLabel(today)}</span>
          </p>
          <p className="text-sm">{getTamer(tamerId).name}</p>
          <p className="text-xs text-slate-400" data-testid="daily-status">
            {done
              ? `오늘 기록: ${done.won ? '승리' : `${done.act}막에서 패배`}`
              : '처음 끝낸 판만 기록에 남습니다'}
            {streak > 1 && ` · ${streak}일째 이어서`}
          </p>
        </div>
      </div>
      <button
        type="button"
        data-testid="daily-start"
        onClick={() => startDaily(today)}
        className={`ui-btn mt-2 min-h-11 w-full text-sm ${done ? 'ui-btn-slate' : ''}`}
      >
        {done ? '연습으로 다시 하기' : '오늘의 판 시작'}
      </button>
    </div>
  );
}

/** 결과 화면: 방금 끝낸 판이 오늘의 판이면 기록됐는지, 연습이었는지 */
export function DailyResultNote() {
  const day = useGame((s) => s.dailyDay);
  const results = useGame((s) => s.daily);
  const endedAt = useGame((s) => s.history[0]?.endedAt);
  if (day === null) return null;
  const streak = dailyStreak(results, day);
  const recorded = results.some((r) => r.day === day && r.endedAt === endedAt);
  return (
    <div
      className="ui-panel w-full max-w-xs p-4 text-left text-sm break-keep"
      data-testid="daily-note"
    >
      <p className="font-bold text-amber-200">오늘의 판 · {dayLabel(day)}</p>
      <p className="text-slate-300">
        {recorded
          ? `기록에 남겼습니다.${streak > 1 ? ` ${streak}일째 이어서 했습니다.` : ''}`
          : '연습이라 그날의 기록은 그대로입니다.'}
      </p>
    </div>
  );
}
