// 막 클리어 (02 7.6), 형태 특성 고르기 (02 12.5), 보스 칩 고르기 (02 17.2)
import { describeChip, type FormTraitId } from '../../core/index';
import { constants, getChip, getForm, getTamer } from '../../data/index';
import { ChipIcon } from '../components/Sprites';
import { displayFormId, Hero, PrimaryButton, ScreenTitle } from '../components/common';
import { RunHeader } from '../components/RunHeader';
import { Screen } from '../components/Screen';
import { STAGE_LABEL } from '../components/labels';
import { useDisplayState, useGame } from '../store';

const TRAIT_TEXT: Record<FormTraitId, { name: string; text: string }> = {
  tough: { name: '단단한 몸', text: `진화할 때 얻는 임시 HP +${constants.FORM_TRAIT_TEMP_HP}` },
  sharp: { name: '날카로운 이빨', text: `공격력 +${constants.FORM_TRAIT_POWER}` },
};

export function ActClearScreen() {
  const state = useDisplayState();
  const dispatch = useGame((s) => s.dispatch);
  const run = state.run;
  const pending = state.pending?.kind === 'actClear' ? state.pending : null;
  if (!run || !pending) return null;
  const traitStage = pending.traitStage;
  const bossChipIds = traitStage ? null : (pending.bossChipIds ?? null);
  const form = traitStage ? getForm(getTamer(run.tamerId).line, traitStage) : null;
  // 새로 열린 단계의 모습을 크게
  const heroId = form?.id ?? displayFormId(run.tamerId, run.maxStage);

  return (
    <Screen backdrop={run.act}>
      <RunHeader state={state} />
      <div className="flex flex-1 flex-col items-center justify-center-safe gap-4 overflow-y-auto px-6 py-4 text-center">
        <ScreenTitle kicker="ACT CLEAR" accent="#fbbf24" center>
          {run.act}막 클리어!
        </ScreenTitle>
        {bossChipIds?.length ? (
          // 보스 칩 단계: 그림이 눌려 제목과 겹치지 않게 작게 고정. 낮은 화면(600px 미만)에서는 칩 셋이 보이게 숨김
          <div className="shrink-0 [@media(max-height:600px)]:hidden">
            <Hero formId={heroId} size={64} ray="252 211 77" />
          </div>
        ) : (
          <Hero formId={heroId} size={120} ray="252 211 77" />
        )}
        {bossChipIds?.length ? (
          // 보스 칩 셋이 낮은 화면(360×568)에서도 한 번에 보이게 요약은 한 줄로
          <p className="text-xs text-slate-300" data-testid="act-clear-summary">
            HP 회복 · {STAGE_LABEL[run.maxStage]}까지 진화 · 최대 메모리 {run.maxMemory}
          </p>
        ) : (
          <>
            <div className="grid w-full max-w-xs grid-cols-3 gap-2">
              <div className="ui-stat">
                HP<b>회복</b>
              </div>
              <div className="ui-stat">
                진화<b>{STAGE_LABEL[run.maxStage]}</b>
              </div>
              <div className="ui-stat">
                최대 메모리<b>{run.maxMemory}</b>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              HP를 회복했고, {STAGE_LABEL[run.maxStage]}까지 진화할 수 있으며, 최대 메모리는{' '}
              {run.maxMemory}입니다.
            </p>
          </>
        )}
        {form ? (
          <div className="w-full max-w-xs" data-testid="form-traits">
            <p className="mb-3 text-sm text-sky-200">
              {form.name}({STAGE_LABEL[form.stage]})의 특성을 고르세요
            </p>
            <div className="flex flex-col gap-3">
              {constants.FORM_TRAITS.map((id, index) => (
                <button
                  key={id}
                  type="button"
                  data-trait={index}
                  onClick={() => dispatch({ type: 'chooseFormTrait', index })}
                  className="ui-choice [--accent:#818cf8]"
                >
                  <b className="block text-white">{TRAIT_TEXT[id].name}</b>
                  <span className="block text-sm text-indigo-200">{TRAIT_TEXT[id].text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : bossChipIds?.length ? (
          <div className="w-full max-w-xs" data-testid="boss-chips">
            <p className="mb-1 text-sm text-amber-200">보스 칩 하나를 고르세요</p>
            <p className="mb-3 text-xs text-slate-400">이번 판에만 쓰는 강한 칩입니다</p>
            <div className="flex flex-col gap-3">
              {bossChipIds.map((chipId, index) => (
                <button
                  key={chipId}
                  type="button"
                  data-boss-chip={index}
                  onClick={() => dispatch({ type: 'chooseBossChip', index })}
                  className="ui-choice flex items-center gap-3 text-left [--accent:#fbbf24]"
                >
                  <ChipIcon chipId={chipId} className="h-9 w-9 shrink-0" />
                  <span>
                    <b className="block text-white">{getChip(chipId).name}</b>
                    <span className="block text-sm text-amber-100">{describeChip(chipId)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="w-full max-w-xs">
            <PrimaryButton testId="proceed" onClick={() => dispatch({ type: 'proceed' })}>
              다음 막으로
            </PrimaryButton>
          </div>
        )}
      </div>
    </Screen>
  );
}
