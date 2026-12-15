import { describeIntent, type GameState, type IntentView } from '../../core/index';
import { getEnemy } from '../../data/index';
import { usePress } from '../input/press';
import { HpBar, StatusRow } from './Bars';
import { ATTRIBUTE_LABEL, ATTRIBUTE_RING } from './labels';
import { BattleSprite, EnemySprite, useFieldDot } from './Sprites';

const INTENT_ICON: Record<IntentView['kind'], string> = {
  attack: '⚔',
  defend: '🛡',
  buff: '▲',
  debuff: '▼',
  mixed: '✦',
};

export function IntentBadge({ intent }: { intent: IntentView }) {
  const damage =
    intent.damage === undefined
      ? ''
      : (intent.hits ?? 1) > 1
        ? ` ${intent.damage}×${intent.hits}`
        : ` ${intent.damage}`;
  return (
    <div
      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
        intent.damage !== undefined ? 'bg-rose-900 text-rose-100' : 'bg-slate-700 text-slate-100'
      }`}
      title={intent.name}
    >
      {intent.reaction && (
        <span className="mr-0.5 text-amber-300" aria-label="반응">
          !
        </span>
      )}
      {INTENT_ICON[intent.kind]}
      {damage}
    </div>
  );
}

/** 낮은 화면에서는 적 칸 아래쪽이 파트너 줄의 버튼(진화 등)과 겹침. 그 버튼을 누르려다 정보 창이 열리지 않게 */
function overPartnerButton(e: React.MouseEvent): boolean {
  return document
    .elementsFromPoint(e.clientX, e.clientY)
    .some((el) => el.closest('[data-testid="partner"] button'));
}

export function EnemyView({
  state,
  index,
  selected = false,
  targetable = false,
  onSelect,
  onInfo,
  size = 80,
}: {
  state: GameState;
  index: number;
  selected?: boolean;
  targetable?: boolean;
  onSelect?: () => void;
  /** 정보 창 열기: 길게 누르거나, 대상으로 고르는 중이 아닐 때 짧게 누름 */
  onInfo?: () => void;
  /** 그림 칸 한 변 (px). 적이 적을수록 크게 (04 B1 배치) */
  size?: number;
}) {
  const compact = size <= 80;
  const enemy = state.battle?.enemies[index];
  // 훅은 일찍 돌아가기 전에 (없는 적이면 빈 id)
  const fieldDot = useFieldDot(enemy?.defId ?? '');
  const tapInfo = (e: React.MouseEvent) => {
    if (!overPartnerButton(e)) onInfo?.();
  };
  const press = usePress(onSelect ?? tapInfo, onInfo);
  if (!enemy) return null;
  const def = getEnemy(enemy.defId);
  const boss = def.tier === 'boss';
  if (!enemy.alive) {
    return <div className="w-full" data-enemy-index={index} />;
  }
  const intent = describeIntent(state, index);
  return (
    <button
      type="button"
      data-enemy-index={index}
      disabled={!onSelect && !onInfo}
      {...press}
      className={`flex w-full min-w-0 flex-col items-center gap-0.5 rounded-xl p-0.5 ${
        selected
          ? 'bg-amber-300/10 ring-2 ring-amber-300'
          : targetable
            ? 'bg-sky-400/10 ring-2 ring-sky-400/60'
            : ''
      }`}
    >
      <IntentBadge intent={intent} />
      <div
        className="flex max-w-full items-end justify-center"
        style={{ width: size, height: size }}
        data-enemy-sprite
      >
        <BattleSprite className="h-full w-full" phase={index + 1} bob={!fieldDot}>
          {/* 흰 외곽 빛은 도트에만 (발밑 그림자까지 빛나면 회색 네모판처럼 보임) */}
          <EnemySprite
            enemyId={def.id}
            className={`h-full w-full ${
              boss
                ? // 보스: 흰 외곽선 두 겹 + 노란 빛 (디 리퍼처럼 배경과 색이 같은 보스도 보이게)
                  '[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_6px_rgb(253_224_71/0.55))]'
                : '[filter:drop-shadow(0_0_1px_rgb(255_255_255/0.85))_drop-shadow(0_0_4px_rgb(255_255_255/0.3))]'
            }`}
            scaled
            who={index}
          />
        </BattleSprite>
      </div>
      <div className="line-clamp-2 max-w-full text-center text-xs leading-tight break-keep text-slate-100 [text-shadow:0_1px_0_#000]">
        {def.name}{' '}
        {def.attribute === 'none' ? null : compact ? (
          <span
            className={`ml-0.5 inline-block h-2 w-2 rounded-full ring-2 ${ATTRIBUTE_RING[def.attribute]}`}
            title={ATTRIBUTE_LABEL[def.attribute]}
            aria-label={ATTRIBUTE_LABEL[def.attribute]}
          />
        ) : (
          <span className={`rounded px-0.5 ring-1 ${ATTRIBUTE_RING[def.attribute]} text-slate-300`}>
            {ATTRIBUTE_LABEL[def.attribute]}
          </span>
        )}
      </div>
      <HpBar hp={enemy.hp} maxHp={enemy.maxHp} shield={enemy.shield} />
      <StatusRow statuses={enemy.statuses} accel={enemy.accel} />
    </button>
  );
}
