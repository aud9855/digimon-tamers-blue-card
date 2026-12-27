// 판 기록 창 (02 21절): 끝난 판 목록과 자세히 보기. 저장된 요약만 읽습니다.
import { describeChip, describeMutation, type TamerId } from '../../core/index';
import {
  getChip,
  getEncounter,
  getEnemy,
  getMutation,
  getTamer,
  getTamers,
} from '../../data/index';
import type { HistoryEntry } from '../history';
import { useGame } from '../store';
import { displayFormId } from './common';
import { CardGroups } from './PileView';
import { ChipIcon, FormSprite, TamerFace } from './Sprites';

function when(ms: number): string {
  return new Date(ms).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Result({ won }: { won: boolean }) {
  return <b className={won ? 'text-amber-300' : 'text-rose-300'}>{won ? '승리' : '패배'}</b>;
}

export function HistoryContent() {
  const history = useGame((s) => s.history);
  const openId = useGame((s) => s.historyId);
  const open = history.find((e) => e.endedAt === openId);
  return (
    <div className="text-sm break-keep" data-testid="history">
      {open ? <Detail entry={open} /> : <List history={history} />}
    </div>
  );
}

function List({ history }: { history: readonly HistoryEntry[] }) {
  const runs = useGame((s) => s.profile.runs);
  const openHistory = useGame((s) => s.openHistory);
  const played = getTamers().flatMap((t) => {
    const r = runs[t.id];
    return r ? [{ id: t.id, name: t.name, ...r }] : [];
  });
  return (
    <>
      {played.length > 0 && (
        <section className="mb-4" data-testid="history-totals">
          <p className="mb-2 text-slate-400">지금까지</p>
          <ul className="grid grid-cols-2 gap-1 text-xs">
            {played.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded bg-slate-800 px-2 py-1.5">
                <TamerFace tamerId={r.id} className="h-5 w-5 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <span className="shrink-0 text-slate-300">
                  {r.played}판 {r.won}승
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mb-2 text-slate-400">최근 판</p>
      {history.length === 0 && (
        <p className="py-6 text-center text-slate-400">
          아직 기록이 없습니다. 판을 끝까지 하면 여기에 남습니다.
        </p>
      )}
      <ul className="space-y-1 pb-2">
        {history.map((e) => (
          <li key={e.endedAt}>
            <button
              type="button"
              data-history={e.endedAt}
              onClick={() => openHistory(e.endedAt)}
              className="flex min-h-14 w-full items-center gap-3 rounded bg-slate-800 px-3 py-2 text-left active:bg-slate-700"
            >
              <TamerFace tamerId={e.tamerId} className="h-8 w-8 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block">
                  {getTamer(e.tamerId).name} <Result won={e.won} />
                </span>
                <span className="block text-xs text-slate-400">
                  {e.act}막 · 덱 {e.deck.length}장{e.hazard > 0 && ` · 해저드 ${e.hazard}`}
                  {e.daily !== undefined && ' · 오늘의 판'}
                </span>
              </span>
              <span className="shrink-0 text-xs text-slate-400">{when(e.endedAt)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** 진 전투의 적 이름. 같은 적은 한 번만 */
function enemyNames(encounterId: string): string {
  return [...new Set(getEncounter(encounterId).enemies.map((id) => getEnemy(id).name))].join(', ');
}

function Detail({ entry: e }: { entry: HistoryEntry }) {
  const openHistory = useGame((s) => s.openHistory);
  const replay = useGame((s) => s.replayRun);
  const phase = useGame((s) => s.state.phase);
  const inRun = phase !== 'title' && phase !== 'runWon' && phase !== 'runLost';
  const tamerId: TamerId = e.tamerId;
  return (
    <div data-testid="history-detail">
      <button
        type="button"
        data-testid="history-back"
        onClick={() => openHistory(null)}
        className="-mt-2 mb-1 min-h-11 text-sky-300"
      >
        ◂ 목록으로
      </button>
      <div className="flex items-center gap-3">
        <FormSprite formId={displayFormId(tamerId, e.maxStage)} className="h-16 w-16 shrink-0" />
        <div className="min-w-0">
          <p className="text-base">
            <b>{getTamer(tamerId).name}</b> <Result won={e.won} />
          </p>
          <p className="text-xs text-slate-400">{when(e.endedAt)}</p>
          {e.encounterId && (
            <p className="text-xs text-rose-200">진 상대: {enemyNames(e.encounterId)}</p>
          )}
        </div>
      </div>
      <div className="my-3 grid grid-cols-3 gap-2">
        <div className="ui-stat">
          도달<b>{e.act}막</b>
        </div>
        <div className="ui-stat">
          지나온 칸<b>{e.nodes}</b>
        </div>
        <div className="ui-stat">
          해저드<b>{e.hazard}</b>
        </div>
      </div>
      <p className="text-slate-300">
        HP {e.hp} / {e.maxHp} · {e.bits} 비트
      </p>
      {e.mutation && (
        <p className="mt-1 text-xs text-slate-300">
          <b className="text-violet-200">변이: {getMutation(e.mutation).name}</b>{' '}
          {describeMutation(e.mutation).good} / {describeMutation(e.mutation).bad}
        </p>
      )}

      <button
        type="button"
        data-testid="history-replay"
        disabled={inRun}
        onClick={() => replay(e)}
        className="ui-btn mt-3 min-h-11 w-full text-sm disabled:opacity-40"
      >
        같은 시드로 다시 하기
      </button>
      <p className="mt-1 text-xs text-slate-400">
        {inRun
          ? '하던 판이 있습니다. 그 판을 끝내거나 포기한 뒤에 할 수 있습니다.'
          : e.daily !== undefined
            ? '그날의 오늘의 판과 같은 조건으로 시작하는 연습입니다. 그 뒤에 게임이 업데이트됐으면 달라질 수 있습니다.'
            : `시드 ${e.seed}. 같은 지도에서 시작합니다. 그 뒤에 게임이 업데이트됐거나 시작 칩이 새로 열렸으면 달라질 수 있습니다.`}
      </p>

      {e.chips.length > 0 && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-3 font-bold text-sky-200">
            칩 {e.chips.length}개
          </summary>
          <ul className="space-y-1.5 text-xs">
            {e.chips.map((id) => (
              <li key={id} className="flex items-center gap-2">
                <ChipIcon chipId={id} className="h-6 w-6 shrink-0" />
                <span>
                  <b className="text-sky-200">{getChip(id).name}</b> {describeChip(id)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-3 font-bold text-sky-200">덱 {e.deck.length}장</p>
      <CardGroups cards={e.deck} />
    </div>
  );
}
