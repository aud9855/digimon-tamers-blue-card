// 도감 (02 13.5): 진화해 본 형태, 만난 적, 테이머별 기록. 프로필만 읽습니다.
// 본 것을 누르면 자세히 (형태: 공격력·임시 HP·필살기, 적: HP·속성·행동 목록). 안 본 것은 누를 수 없음
import { useState, type ReactNode } from 'react';
import {
  describeCard,
  describeEnemyMove,
  describePassive,
  type EnemyDef,
  type FormDef,
  type TamerDef,
} from '../../core/index';
import {
  constants,
  getCard,
  getEnemies,
  getForm,
  getForms,
  getTamers,
  hasForm,
} from '../../data/index';
import { useGame } from '../store';
import { ATTRIBUTE_LABEL, ENEMY_TIER_LABEL, STAGE_LABEL } from './labels';
import { EnemySprite, FormSprite } from './Sprites';

export function CodexContent() {
  const profile = useGame((s) => s.profile);
  const forms = new Set(profile.codex.forms);
  const enemies = new Set(profile.codex.enemies);
  const allForms = getForms();
  const allEnemies = getEnemies();
  const [detail, setDetail] = useState<ReactNode>(null);
  // 지금 싸우는 적은 다음 행동만 알 수 있음(정보 창)으로 두고, 나머지 행동은 전투가 끝난 뒤에
  const battle = useGame((s) => (s.state.phase === 'battle' ? s.state.battle : null));
  const fighting = new Set(battle?.enemies.map((e) => e.defId));
  return (
    <div className="text-sm" data-testid="codex">
      <p className="mb-2 text-slate-400">테이머 기록</p>
      <ul className="mb-4 space-y-1">
        {getTamers().map((t) => {
          const r = profile.runs[t.id];
          const open = profile.unlocks.tamers.includes(t.id);
          return (
            <li key={t.id} className="rounded bg-slate-800 px-3 py-2">
              <div className="flex justify-between">
                <span className={open ? '' : 'text-slate-500'}>{open ? t.name : '???'}</span>
                <span className="text-slate-300">
                  {r ? `${r.won}승 / ${r.played}판` : '기록 없음'}
                </span>
              </div>
              {open && (
                <p className="mt-1 text-xs text-slate-400" data-codex-lineage={t.id}>
                  {lineageNames(t, forms).join(' → ')}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <p className="mb-2 text-slate-400">
        형태 {allForms.filter((f) => forms.has(f.id)).length} / {allForms.length}
      </p>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {allForms.map((f) => {
          const seen = forms.has(f.id);
          return (
            <button
              type="button"
              key={f.id}
              data-codex-form={f.id}
              disabled={!seen}
              onClick={() => setDetail(<FormDetail form={f} />)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-lg bg-slate-800 p-1 text-center text-xs ${
                seen ? 'text-white' : 'text-slate-500'
              }`}
            >
              {seen ? (
                <FormSprite formId={f.id} className="h-12 w-12" />
              ) : (
                <FormSprite
                  formId={f.id}
                  className="h-12 w-12 opacity-20 brightness-0"
                  decorative
                />
              )}
              <b>{seen ? f.name : '???'}</b>
              <span className="opacity-80">{f.rampage ? '폭주' : STAGE_LABEL[f.stage]}</span>
            </button>
          );
        })}
      </div>

      <p className="mb-2 text-slate-400">
        만난 적 {allEnemies.filter((e) => enemies.has(e.id)).length} / {allEnemies.length}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {allEnemies.map((e) => {
          const seen = enemies.has(e.id);
          return (
            <button
              type="button"
              key={e.id}
              data-codex-enemy={e.id}
              disabled={!seen}
              onClick={() => setDetail(<EnemyDetail enemy={e} fighting={fighting.has(e.id)} />)}
              className={`rounded-lg p-2 text-center text-xs ${
                seen ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-500'
              }`}
            >
              <EnemySprite
                enemyId={e.id}
                className={`mx-auto h-10 w-10 ${seen ? '' : 'opacity-20 brightness-0'}`}
                decorative={!seen}
              />
              {seen ? e.name : '???'}
            </button>
          );
        })}
      </div>
      <p className="mt-4 mb-1 text-xs text-slate-500">
        시작 칩 {profile.unlocks.startChips.length}개 열림 · 디지털 해저드 {profile.unlocks.hazard}
        단계까지 열림
      </p>
      {detail && (
        <button
          type="button"
          data-testid="codex-detail"
          onClick={() => setDetail(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 px-6 py-10 text-left"
        >
          <span className="block max-h-full w-full max-w-xs overflow-y-auto rounded-2xl bg-slate-800 p-4 break-keep">
            {detail}
            <span className="mt-3 block text-center text-xs text-slate-400">누르면 닫힘</span>
          </span>
        </button>
      )}
    </div>
  );
}

/** 형태의 수치 (정의에 적힌 값, 판에서 고른 특성은 넣지 않음) */
export function FormDetail({ form }: { form: FormDef }) {
  const card = form.signatureCardId ? getCard(form.signatureCardId) : null;
  return (
    <>
      <DetailHead
        sprite={<FormSprite formId={form.id} className="h-16 w-16" />}
        name={form.name}
        sub={`${form.rampage ? '폭주' : STAGE_LABEL[form.stage]} · 속성 ${ATTRIBUTE_LABEL[form.attribute]}`}
      />
      <span className="mt-2 block">
        공격력 <b>+{form.power}</b>
        {form.tempHp > 0 && (
          <>
            {' '}
            · 진화할 때 임시 HP <b>{form.tempHp}</b>
          </>
        )}
      </span>
      {form.passive && (
        <span className="mt-2 block">
          패시브 <b className="text-orange-200">{form.passive.name}</b>{' '}
          {describePassive(form.passive)}
        </span>
      )}
      {card && (
        <span className="mt-2 block">
          필살기 <b className="text-amber-200">{card.name}</b> (비용 {card.base.cost}){' '}
          {describeCard(card.id, false)}
        </span>
      )}
    </>
  );
}

/** 적의 수치와 행동 목록 (정의에 적힌 값) */
export function EnemyDetail({
  enemy,
  fighting = false,
}: {
  enemy: EnemyDef;
  /** 지금 싸우는 적이면 행동 목록을 숨김 */
  fighting?: boolean;
}) {
  return (
    <>
      <DetailHead
        sprite={<EnemySprite enemyId={enemy.id} className="h-16 w-16" />}
        name={enemy.name}
        sub={`${ENEMY_TIER_LABEL[enemy.tier]} · 속성 ${ATTRIBUTE_LABEL[enemy.attribute]} · HP ${enemy.maxHp}`}
      />
      {fighting ? (
        <span className="mt-2 block">행동 목록은 이 전투가 끝나면 볼 수 있습니다.</span>
      ) : (
        enemy.moves.map((move) => (
          <span key={move.id} className="mt-1.5 block" data-codex-move={move.id}>
            <b className="text-rose-200">{move.name}</b> {describeEnemyMove(enemy.id, move.id)}
          </span>
        ))
      )}
      <span className="mt-2 block text-xs text-slate-400">
        기본 수치입니다. 해저드, 변이, 속성 상성에 따라 달라집니다.
      </span>
    </>
  );
}

function DetailHead({ sprite, name, sub }: { sprite: ReactNode; name: string; sub: string }) {
  return (
    <span className="flex items-center gap-3">
      {sprite}
      <span className="min-w-0">
        <b className="block text-base">{name}</b>
        <span className="block text-xs text-slate-400">{sub}</span>
      </span>
    </span>
  );
}

/** 진화 계열 전체 이름: 유년기(도감 표시만) + 게임 형태들. 아직 못 본 형태는 ??? */
function lineageNames(tamer: TamerDef, seen: Set<string>): string[] {
  const forms = constants.STAGE_ORDER.filter((s) => hasForm(tamer.line, s)).map((s) =>
    getForm(tamer.line, s),
  );
  return [...(tamer.babyNames ?? []), ...forms.map((f) => (seen.has(f.id) ? f.name : '???'))];
}
