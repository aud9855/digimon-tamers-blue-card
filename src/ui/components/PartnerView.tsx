import {
  currentForm,
  describeGauge,
  isMatrix,
  previewEvolveCost,
  type GameState,
} from '../../core/index';
import { getTamer } from '../../data/index';
import { HpBar, StatusRow } from './Bars';
import { BattleSprite, FormSprite, TamerFace, useFieldDot } from './Sprites';
import { ATTRIBUTE_RING, STAGE_LABEL } from './labels';
import { useBattleIntro } from '../battleIntro';

/** 파트너(HP·실드·임시 HP·단계)와 디아크 진화 버튼, 폭주 버튼.
 *  전투 무대 왼쪽 아래에 크게 서고, 정보는 오른쪽 반투명 판에 (04 B1 배치 B) */
export function PartnerView({
  state,
  onEvolve,
  onRampage,
  onInfo,
}: {
  state: GameState;
  onEvolve?: () => void;
  /** 폭주 진화를 할 수 있을 때만 (02 13.2) */
  onRampage?: () => void;
  /** 정보 판을 눌렀을 때 (정보 창 열기) */
  onInfo?: () => void;
}) {
  const run = state.run;
  const battle = state.battle;
  const intro = useBattleIntro((s) => (s.running ? s.ms : 0));
  if (!run || !battle) return null;
  const form = currentForm(state);
  const fieldDot = useFieldDot(form.id);
  const cost = previewEvolveCost(state);
  const gauge = describeGauge(state);
  const tooHot = gauge?.name === '열기' && gauge.value > (gauge.limit ?? Infinity);
  const glow = battle.rampage
    ? '[filter:drop-shadow(0_0_6px_#f43f5e)]'
    : isMatrix(state)
      ? '[filter:drop-shadow(0_0_6px_#fcd34d)]'
      : '';
  const stageLabel = `${form.name} · ${
    battle.rampage ? '폭주' : isMatrix(state) ? '매트릭스' : STAGE_LABEL[battle.stage]
  }`;
  return (
    <div className="flex items-end gap-2 px-2" data-testid="partner">
      <div
        className={`flex h-28 w-28 shrink-0 items-end justify-center ${intro ? 'bc-run-in-l' : ''}`}
        style={intro ? { animationDuration: `${intro}ms` } : undefined}
        data-form={form.id}
      >
        <BattleSprite className="h-full w-full" bob={!fieldDot}>
          {/* 빛 필터는 숨쉬는 층 안쪽 그림에: 한 번 그린 것을 층째 움직여 숨쉴 때마다 다시 그리지 않음 */}
          <FormSprite formId={form.id} className={`h-full w-full ${glow}`} scaled who="player" />
        </BattleSprite>
      </div>
      <button
        type="button"
        data-testid="partner-info"
        disabled={!onInfo}
        onClick={onInfo}
        className={`relative mb-1 min-h-11 min-w-0 flex-1 rounded-lg bg-slate-950/70 px-2 py-1 text-left ring-1 ${ATTRIBUTE_RING[form.attribute]}`}
      >
        {/* 패시브 게이지 (02 18.1): 정보 판 위에 걸친 이름표. 이름 줄을 좁히지 않게.
            손패가 두 줄이면 적 체력 막대가 오른쪽 위에 걸치므로 왼쪽에 둠 */}
        {gauge && (
          <span
            data-testid="gauge"
            className={`absolute -top-4 left-1 rounded px-1.5 text-xs leading-4 font-bold whitespace-nowrap ring-1 ${
              tooHot
                ? 'bg-rose-800 text-white ring-rose-300'
                : 'bg-slate-950/90 text-orange-200 ring-orange-300/50'
            }`}
          >
            {gauge.name} {gauge.value}
            {gauge.limit !== undefined && `/${gauge.limit}`}
            {gauge.extra && ` · ${gauge.extra}`}
          </span>
        )}
        <div className="flex min-w-0 items-center gap-1 text-xs">
          <span title={getTamer(run.tamerId).name} className="shrink-0">
            <TamerFace tamerId={run.tamerId} className="h-4 w-4" />
          </span>
          <span
            className={`min-w-0 truncate font-bold ${battle.rampage ? 'text-rose-400' : 'text-slate-100'}`}
          >
            {stageLabel}
          </span>
        </div>
        <HpBar hp={run.hp} maxHp={run.maxHp} shield={battle.shield} tempHp={battle.tempHp} />
        <StatusRow statuses={battle.statuses} />
      </button>
      {onRampage ? (
        <button
          type="button"
          data-testid="rampage"
          onClick={onRampage}
          className="mb-1 flex h-14 w-14 shrink-0 flex-col motion-safe:animate-pulse items-center justify-center rounded-full bg-rose-700 text-xs font-bold"
        >
          <span>폭주</span>
          <span>◆0</span>
        </button>
      ) : (
        <button
          type="button"
          data-testid="evolve"
          disabled={cost === null || !onEvolve}
          onClick={onEvolve}
          className="mb-1 flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full bg-sky-600 shadow-[0_2px_0_#053c66] text-xs font-bold disabled:bg-slate-700 disabled:text-slate-500"
        >
          <span>진화</span>
          <span>{cost === null ? '—' : `◆${cost}`}</span>
        </button>
      )}
    </div>
  );
}
