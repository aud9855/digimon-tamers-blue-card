// 꾸미기 고르기 (02 20.4): 업적 창 위쪽에 접혀 있음. 열린 것만 누를 수 있습니다.
import { isCosmeticOpen, type CosmeticKind } from '../../core/index';
import { getAchievement, getCosmetics } from '../../data/index';
import { useGame } from '../store';
import { CardBack } from './CardBack';

export function CosmeticPicker() {
  const profile = useGame((s) => s.profile);
  const choose = useGame((s) => s.chooseCosmetic);
  const of = (kind: CosmeticKind) => getCosmetics().filter((c) => c.kind === kind);
  const openTitles = of('title').filter((c) => isCosmeticOpen(profile, 'title', c.id));
  const { cardBack, title } = profile.cosmetics;
  return (
    <details className="mb-5" data-testid="cosmetics">
      <summary
        data-testid="open-cosmetics"
        className="flex min-h-11 cursor-pointer items-center justify-between rounded-lg border border-slate-600 px-3 font-bold text-sky-200"
      >
        꾸미기 (카드 뒷면·칭호)
        <span aria-hidden="true">▾</span>
      </summary>
      <p className="mt-3 mb-2 text-slate-400">카드 뒷면</p>
      <div className="grid grid-cols-3 gap-2">
        {[null, ...of('cardBack')].map((c) => {
          const id = c?.id ?? null;
          const open = id === null || isCosmeticOpen(profile, 'cardBack', id);
          return (
            <button
              key={id ?? 'default'}
              type="button"
              data-cosmetic={id ?? 'default-back'}
              disabled={!open}
              aria-pressed={cardBack === id}
              onClick={() => choose('cardBack', id)}
              className={`flex min-h-11 flex-col items-center gap-1 rounded-lg border-2 px-1 py-2 text-center text-xs ${
                cardBack === id ? 'border-amber-300 bg-slate-800' : 'border-slate-700 bg-slate-900'
              }`}
            >
              <CardBack backId={id} className={`h-14 w-11 ${open ? '' : 'opacity-25 grayscale'}`} />
              <span className={open ? 'text-slate-200' : 'text-slate-500'}>
                {c?.name ?? '블루 카드'}
              </span>
              {!open && c && (
                <span className="text-slate-400">업적: {getAchievement(c.achievementId).name}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-4 mb-2 text-slate-400">
        칭호 {openTitles.length} / {of('title').length}
      </p>
      <div className="flex flex-wrap gap-2">
        {[null, ...openTitles].map((c) => (
          <button
            key={c?.id ?? 'none'}
            type="button"
            data-cosmetic={c?.id ?? 'no-title'}
            aria-pressed={title === (c?.id ?? null)}
            onClick={() => choose('title', c?.id ?? null)}
            className={`min-h-11 rounded-lg border-2 px-3 text-xs ${
              title === (c?.id ?? null)
                ? 'border-amber-300 bg-slate-800 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            {c?.name ?? '없음'}
          </button>
        ))}
      </div>
    </details>
  );
}
