// 카드 고르기 (02 7.1): 전투 보상, 테이머 특성, 이벤트
import { useState } from 'react';
import { describeChip, describeGoal, getLegalActions, type GameState } from '../../core/index';
import { getCard, getChip, getGoal } from '../../data/index';
import { CardView } from '../components/CardView';
import { CardZoom, PrimaryButton, ScreenTitle } from '../components/common';
import { RunHeader } from '../components/RunHeader';
import { Screen } from '../components/Screen';
import { ChipIcon, FormSprite } from '../components/Sprites';
import { signed, type Gains } from '../gains';
import { usePress } from '../input/press';
import { lockInput } from '../inputGuard';
import { useDisplayState, useGame } from '../store';

interface Offered {
  defId: string;
  upgraded: boolean;
}

export function RewardScreen() {
  const state = useDisplayState();
  const dispatch = useGame((s) => s.dispatch);
  const gains = useGame((s) => s.gains);
  return (
    <RewardView
      state={state}
      gains={gains}
      onPick={(index) => dispatch({ type: 'pickCard', index })}
      onSkip={() => dispatch({ type: 'skipCards' })}
    />
  );
}

/** 상태를 받아 그리기만 함 (테스트에서 바로 씀) */
export function RewardView({
  state,
  gains,
  onPick,
  onSkip,
}: {
  state: GameState;
  gains: Gains;
  onPick: (index: number) => void;
  onSkip: () => void;
}) {
  const [zoom, setZoom] = useState<Offered | null>(null);
  const pending = state.pending?.kind === 'reward' ? state.pending : null;
  if (!pending) return null;
  const offer = pending.offers[0];
  const legal = getLegalActions(state);
  const { battle, bits, goal, chips, curses } = gains;

  return (
    <Screen backdrop={state.run?.act}>
      <RunHeader state={state} />
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 pt-2 pb-1">
        {/* 제목 옆에 전투 결과와 비트를 두어, 낮은 화면(568px)에서도 카드가 잘리지 않게 */}
        <div className="flex items-end gap-3">
          <ScreenTitle
            kicker={battle ? 'BATTLE CLEAR' : 'CARD'}
            accent={battle ? '#fbbf24' : '#38bdf8'}
          >
            {battle ? '승리!' : '카드 고르기'}
          </ScreenTitle>
          <div className="min-w-0 flex-1 text-sm leading-tight">
            {battle && (
              <p className="text-slate-200" data-testid="battle-summary">
                {battle.turns}턴 ·{' '}
                {battle.hpChange === 0 ? 'HP 그대로' : `HP ${signed(battle.hpChange)}`}
              </p>
            )}
            {bits && (
              <p className="text-amber-200" data-testid="gain-bits">
                <b className="text-amber-300">{signed(bits.change)} 비트</b>{' '}
                <span className="text-xs whitespace-nowrap">(지금 {bits.total})</span>
              </p>
            )}
          </div>
          {battle && (
            <div className="relative h-16 w-16 shrink-0" data-testid="winner">
              <span className="absolute bottom-0 left-1/2 h-2 w-3/4 -translate-x-1/2 rounded-[50%] bg-black/45" />
              <FormSprite formId={battle.formId} breathe className="relative h-full w-full" />
            </div>
          )}
        </div>
        {goal && (
          <p
            className={`text-xs ${goal.achieved ? 'text-amber-200' : 'text-slate-400'}`}
            data-testid="gain-goal"
          >
            {goal.achieved ? <b>목표 달성!</b> : '목표 놓침:'} {getGoal(goal.goalId).name} ·{' '}
            {describeGoal(goal.goalId, state.run?.act ?? 1)}
            {goal.achieved && ` (+${goal.bits} 비트 포함)`}
          </p>
        )}
        {chips.length > 0 && (
          <div className="ui-panel space-y-1.5 px-3 py-1.5">
            {chips.map((id) => (
              <div key={id} className="flex items-center gap-2" data-testid="gain-chip">
                <ChipIcon chipId={id} className="h-8 w-8 shrink-0" />
                <div className="min-w-0 text-xs leading-tight">
                  <p className="text-sm font-bold text-sky-200">{getChip(id).name}</p>
                  <p className="text-slate-300">{describeChip(id)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        {curses.map((id, i) => (
          <p key={`${id}-${i}`} className="text-xs text-rose-300" data-testid="gain-curse">
            저주 카드가 덱에 들어옴: {getCard(id).name}
          </p>
        ))}
        <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm text-slate-300">
          <span>
            덱에 넣을 카드를 한 장 고르세요
            {pending.offers.length > 1 ? ` (남은 고르기 ${pending.offers.length})` : ''}
          </span>
          <span className="text-xs text-slate-400">길게 누르면 크게</span>
        </p>
        <div className="grid grid-cols-3 gap-3" data-testid="offer">
          {offer?.cards.map((c, index) => (
            <OfferCard
              key={`${c.defId}-${index}`}
              card={c}
              index={index}
              disabled={!legal.some((a) => a.type === 'pickCard' && a.index === index)}
              onPick={() => onPick(index)}
              onZoom={() => setZoom(c)}
            />
          ))}
        </div>
      </div>
      <div className="px-4 pt-2 pb-4">
        <PrimaryButton tone="slate" testId="skip" onClick={onSkip}>
          건너뛰기
        </PrimaryButton>
      </div>
      {zoom && (
        <CardZoom
          defId={zoom.defId}
          upgraded={zoom.upgraded}
          onClose={() => {
            lockInput(); // 닫으려고 두 번 누른 것이 아래 카드를 고르지 않게
            setZoom(null);
          }}
        />
      )}
    </Screen>
  );
}

/** 짧게 누르면 고르고, 길게 누르면 크게 보기 (고르면 되돌릴 수 없으므로) */
function OfferCard({
  card,
  index,
  disabled,
  onPick,
  onZoom,
}: {
  card: Offered;
  index: number;
  disabled: boolean;
  onPick: () => void;
  onZoom: () => void;
}) {
  const press = usePress(onPick, onZoom);
  return (
    <button
      type="button"
      data-offer-index={index}
      disabled={disabled}
      {...press}
      className="transition-transform active:-translate-y-1"
    >
      <CardView defId={card.defId} upgraded={card.upgraded} size="offer" />
    </button>
  );
}
