// 전투 정보 창: 적의 다음 행동·상성·상태, 내 파트너, 동료 (보기 전용). 글과 수치는 core가 줌
import type { ReactNode } from 'react';
import {
  currentForm,
  describeAffix,
  describeCard,
  describeIntentDetail,
  describeMatchup,
  describePassive,
  describeStatuses,
  formPower,
  isMatrix,
  type GameState,
  type StatusView,
} from '../../core/index';
import { getAffix, getCard, getEnemy } from '../../data/index';
import { useDisplayState, useGame, type InfoTarget } from '../store';
import { ATTRIBUTE_LABEL, ENEMY_TIER_LABEL, STAGE_LABEL } from './labels';
import { EnemySprite, FormSprite } from './Sprites';

export function BattleInfoContent() {
  const state = useDisplayState();
  const target = useGame((s) => s.infoTarget);
  return target && <BattleInfo state={state} target={target} />;
}

/** 상태를 받아 그리기만 함 (테스트에서 바로 씀) */
export function BattleInfo({ state, target }: { state: GameState; target: InfoTarget }) {
  if (!state.battle || !state.run) return <Gone />;
  return (
    <div className="space-y-3 pb-2 text-sm break-keep" data-testid="battle-info">
      {target.kind === 'enemy' && <EnemyInfo state={state} index={target.index} />}
      {target.kind === 'partner' && <PartnerInfo state={state} />}
      {target.kind === 'companions' && <CompanionInfo state={state} />}
    </div>
  );
}

function Gone() {
  return <p className="py-6 text-center text-sm text-slate-400">지금은 볼 것이 없습니다</p>;
}

function EnemyInfo({ state, index }: { state: GameState; index: number }) {
  const enemy = state.battle?.enemies[index];
  if (!enemy?.alive) return <Gone />;
  const def = getEnemy(enemy.defId);
  const intent = describeIntentDetail(state, index);
  const matchup = describeMatchup(state, index);
  return (
    <>
      <Head
        sprite={<EnemySprite enemyId={def.id} className="h-14 w-14" />}
        name={def.name}
        sub={`${ENEMY_TIER_LABEL[def.tier]} · 속성 ${ATTRIBUTE_LABEL[def.attribute]}`}
        hp={`HP ${enemy.hp}/${enemy.maxHp}`}
      />
      <Section title="다음 행동">
        <p>
          <b className="text-rose-200">{intent.name}</b> {intent.text}
        </p>
        {intent.badgeDamage !== undefined && (
          <p className="mt-1 text-xs text-slate-400">
            지금 턴을 끝내면 들어올 피해입니다. 머리 위 숫자 {intent.badgeDamage}에는 가속과 취약의
            변화가 아직 들어 있지 않습니다.
          </p>
        )}
        {intent.reaction && (
          <p className="mt-1 text-xs text-amber-200">
            <b>!</b> 상황을 보고 끼어든 행동입니다. 같은 반응은 전투에 한 번만 합니다.
          </p>
        )}
      </Section>
      {enemy.affixId && (
        // 기세 (02 17.1): 전투 위 줄과 같은 글, 그 막의 수치로
        <Section title="기세">
          <p data-testid="info-affix">
            <b className="text-rose-200">{getAffix(enemy.affixId).name}</b>{' '}
            {describeAffix(enemy.affixId, state.run?.act ?? 1, state.battle?.kind ?? 'normal')}
          </p>
        </Section>
      )}
      <Section title="속성 상성">
        {matchup.deal === 1 && matchup.take === 1 ? (
          <p>서로 유리하거나 불리하지 않음</p>
        ) : (
          <p>
            내 공격 ×{matchup.deal} {matchup.deal > 1 ? '(유리)' : '(불리)'}, 이 적의 공격 ×
            {matchup.take} {matchup.take < 1 ? '(유리)' : '(불리)'}
          </p>
        )}
      </Section>
      <Section title="걸린 상태">
        <StatusList
          statuses={describeStatuses(enemy.statuses, 'enemy', enemy.accel)}
          extra={
            enemy.shield > 0
              ? [['실드', enemy.shield, '피해를 먼저 막음, 이 적의 차례가 오면 사라짐']]
              : []
          }
        />
      </Section>
    </>
  );
}

function PartnerInfo({ state }: { state: GameState }) {
  const { battle, run } = state;
  if (!battle || !run) return <Gone />;
  const form = currentForm(state);
  const stage = battle.rampage ? '폭주' : isMatrix(state) ? '매트릭스' : STAGE_LABEL[battle.stage];
  const extra: ExtraStatus[] = [];
  if (battle.shield > 0) {
    const keep = form.passive?.shieldKeepPct;
    const fade = keep ? `다음 내 턴이 오면 ${keep}%만 남음` : '다음 내 턴이 오면 사라짐';
    extra.push(['실드', battle.shield, `피해를 먼저 막음, ${fade}`]);
  }
  if (battle.tempHp > 0) extra.push(['임시 HP', battle.tempHp, '실드 다음, HP보다 먼저 깎임']);
  return (
    <>
      <Head
        sprite={<FormSprite formId={form.id} className="h-14 w-14" />}
        name={form.name}
        sub={`${stage} · 속성 ${ATTRIBUTE_LABEL[form.attribute]}`}
        hp={`HP ${Math.max(0, run.hp)}/${run.maxHp}`}
      />
      {form.passive && (
        <Section title={`패시브: ${form.passive.name}`}>
          <p data-testid="info-passive">{describePassive(form.passive)}</p>
        </Section>
      )}
      <Section title="공격력">
        <p>
          <b className="text-sky-200">+{formPower(state)}</b> 카드·칩·동료가 주는 피해 한 번마다
          더해짐
        </p>
      </Section>
      <Section title="걸린 상태">
        <StatusList statuses={describeStatuses(battle.statuses, 'player')} extra={extra} />
      </Section>
    </>
  );
}

function CompanionInfo({ state }: { state: GameState }) {
  const companions = state.battle?.companions ?? [];
  if (companions.length === 0) return <Gone />;
  return (
    <>
      {companions.map((c) => (
        <Section key={c.uid} title={`${getCard(c.defId).name}${c.upgraded ? '+' : ''}`}>
          <p>{describeCard(c.defId, c.upgraded)}</p>
        </Section>
      ))}
      {isMatrix(state) ? (
        <p className="text-xs text-amber-200">
          매트릭스 에볼루션 중에는 동료 효과가 꺼져 있습니다.
        </p>
      ) : (
        <p className="text-xs text-slate-400">동료는 전투가 끝날 때까지 남아 도와줍니다.</p>
      )}
    </>
  );
}

function Head({
  sprite,
  name,
  sub,
  hp,
}: {
  sprite: ReactNode;
  name: string;
  sub: string;
  hp: string;
}) {
  return (
    <div className="flex items-center gap-3">
      {sprite}
      <div className="min-w-0">
        <b className="block text-base">{name}</b>
        <span className="block text-xs text-slate-400">{sub}</span>
        <span className="block text-xs text-rose-300">{hp}</span>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg bg-slate-800 px-3 py-2">
      <h3 className="mb-0.5 text-xs font-bold text-sky-200">{title}</h3>
      {children}
    </section>
  );
}

/** core의 상태 효과가 아닌 것 (실드, 임시 HP): 이름, 수치, 뜻 */
type ExtraStatus = [name: string, amount: number, text: string];

function StatusList({ statuses, extra }: { statuses: StatusView[]; extra: ExtraStatus[] }) {
  const rows: ExtraStatus[] = [
    ...statuses.map((s): ExtraStatus => [s.name, s.amount, s.text]),
    ...extra,
  ];
  if (rows.length === 0) return <p className="text-slate-400">없음</p>;
  return (
    <ul className="space-y-1">
      {rows.map(([name, amount, text]) => (
        <li key={name}>
          <b className="text-amber-200">
            {name} {amount}
          </b>{' '}
          {text}
        </li>
      ))}
    </ul>
  );
}
