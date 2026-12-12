// 덱·카드 더미 보기 창의 내용 (보기 전용). 종류별로 묶고 같은 카드는 ×N, 누르면 크게
import { useState } from 'react';
import type { GameState } from '../../core/index';
import { groupPile, pileCards, PILE_TYPE_LABEL, type PileEntry, type PileKind } from '../pile';
import { useDisplayState } from '../store';
import { CardView } from './CardView';

export function PileContent({ kind }: { kind: PileKind }) {
  const state = useDisplayState();
  return <PileList state={state} kind={kind} />;
}

/** 상태를 받아 그리기만 함 (테스트에서 바로 씀) */
export function PileList({ state, kind }: { state: GameState; kind: PileKind }) {
  const [zoom, setZoom] = useState<PileEntry | null>(null);
  const cards = pileCards(state, kind);
  const groups = groupPile(cards);
  return (
    <div className="pb-2" data-testid="pile-list">
      <p className="text-xs text-slate-400">
        {cards.length}장
        {kind === 'draw' && cards.length > 1 && ' · 이름순으로 보여 줌, 뽑을 순서는 알 수 없음'}
      </p>
      {groups.length === 0 && <p className="py-6 text-center text-sm text-slate-400">비어 있음</p>}
      {groups.map((group) => (
        <section key={group.type} className="mt-3">
          <h3 className="mb-1.5 text-xs font-bold text-sky-200">
            {PILE_TYPE_LABEL[group.type]} {group.total}
          </h3>
          <div className="grid grid-cols-4 gap-x-2 gap-y-3">
            {group.entries.map((entry) => (
              <button
                key={`${entry.defId}|${entry.upgraded ? 1 : 0}`}
                type="button"
                data-pile-card={entry.defId}
                onClick={() => setZoom(entry)}
                className="relative text-left"
              >
                <CardView defId={entry.defId} upgraded={entry.upgraded} still />
                {entry.count > 1 && (
                  <span className="absolute -top-1.5 -right-1.5 rounded-full bg-amber-400 px-1.5 text-xs font-black text-slate-950">
                    ×{entry.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
      {zoom && (
        <button
          type="button"
          data-testid="pile-zoom"
          onClick={() => setZoom(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
        >
          <CardView defId={zoom.defId} upgraded={zoom.upgraded} size="large" />
        </button>
      )}
    </div>
  );
}
