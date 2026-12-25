import {
  describeAffix,
  describeIntent,
  type AttackPreview,
  type GameState,
  type IntentView,
} from '../../core/index';
import { getAffix, getEnemy } from '../../data/index';
import { usePress } from '../input/press';
import { HpBar, StatusRow } from './Bars';
import { ATTRIBUTE_LABEL, ATTRIBUTE_RING } from './labels';
import { BattleSprite, EnemySprite, useFieldDot } from './Sprites';
import { useBattleIntro } from '../battleIntro';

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

/**
 * 고른 카드의 예상 피해. 그림에 겹쳐 그려 적 칸 크기를 바꾸지 않음.
 * atTop: 낮은 화면처럼 칸이 작으면 그림 위쪽에 (아래쪽은 당겨쓰기 경고에 덮임)
 */
function AttackPreviewBadge({ preview, atTop }: { preview: AttackPreview; atTop: boolean }) {
  const { damage, hpLost, attrMult, kills, randomHits } = preview;
  const matchup =
    attrMult > 1 ? (
      <span className="text-lime-300">유리</span>
    ) : attrMult < 1 ? (
      <span className="text-rose-300">불리</span>
    ) : null;
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center ${atTop ? 'top-0' : 'bottom-0'}`}
      data-testid="attack-preview"
    >
      <span
        className={`flex flex-col items-center rounded-md px-1.5 py-0.5 text-center text-xs leading-tight font-bold whitespace-nowrap ring-1 ${
          kills
            ? 'bg-amber-300 text-slate-950 ring-amber-100'
            : 'bg-slate-950/90 text-slate-100 ring-slate-500'
        }`}
      >
        {randomHits ? (
          // 몇 번 맞을지 모르므로 깎일 HP는 적지 않음
          <>
            <span>무작위</span>
            <span>
              {damage}×{randomHits} {matchup}
            </span>
          </>
        ) : (
          <>
            <span>예상 {damage}</span>
            {/* 실드에 막히면 숫자만큼 HP가 줄지 않으므로 따로 적음 */}
            {hpLost < damage && !kills && <span className="text-shield">HP −{hpLost}</span>}
            {kills ? <span>쓰러뜨림</span> : matchup}
          </>
        )}
      </span>
    </div>
  );
}

/** 적 칸이 파트너 줄의 버튼(진화 등)과 겹쳐도 그 버튼을 누르려다 정보 창이 열리지 않게 (겹침은 enemyLayout이 막지만 아주 낮은 화면 대비) */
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
  compact = false,
  preview,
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
  /** 낮은 무대: 이름 한 줄, HP 숫자는 막대 안, 기세는 화면 위 줄에만, 상태는 짧게 (../enemyBoxSize) */
  compact?: boolean;
  /** 고른 카드를 냈을 때 이 적이 받을 피해 */
  preview?: AttackPreview;
}) {
  const enemy = state.battle?.enemies[index];
  // 훅은 일찍 돌아가기 전에 (없는 적이면 빈 id)
  const fieldDot = useFieldDot(enemy?.defId ?? '');
  // 전투 시작: 오른쪽에서 달려 들어옴 (그림 칸만, 이름·행동 표시는 제자리)
  const intro = useBattleIntro((s) => (s.running ? s.ms : 0));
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
      className={`flex w-full min-w-0 flex-col items-center rounded-xl p-0.5 ${compact ? '' : 'gap-0.5'} ${
        selected
          ? 'bg-amber-300/10 ring-2 ring-amber-300'
          : targetable
            ? 'bg-sky-400/10 ring-2 ring-sky-400/60'
            : ''
      }`}
    >
      {/* 압축 배치: 행동 표시를 그림 위쪽에 조금 걸침 */}
      <div className={compact ? 'z-10 -mb-1.5' : undefined}>
        <IntentBadge intent={intent} />
      </div>
      <div
        className={`relative flex max-w-full items-end justify-center ${intro ? 'bc-run-in-r' : ''}`}
        style={{
          width: size,
          height: size,
          ...(intro ? { animationDuration: `${intro}ms` } : {}),
        }}
        data-enemy-sprite
      >
        {preview && <AttackPreviewBadge preview={preview} atTop={size <= 64} />}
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
      <div
        className={`max-w-full text-center text-xs leading-tight ${compact ? 'flex items-center px-0.5' : 'line-clamp-2'} break-keep text-slate-100 [text-shadow:0_1px_0_#000]`}
      >
        {/* 압축 배치: 이름이 길면 이름만 자르고 속성 표시는 남김 */}
        {compact ? <span className="min-w-0 truncate">{def.name}</span> : `${def.name} `}
        {def.attribute === 'none' ? null : compact || size <= 80 ? (
          <span
            className={`${compact ? 'ml-1.5 shrink-0' : 'ml-0.5'} inline-block h-2 w-2 rounded-full ring-2 ${ATTRIBUTE_RING[def.attribute]}`}
            title={ATTRIBUTE_LABEL[def.attribute]}
            aria-label={ATTRIBUTE_LABEL[def.attribute]}
          />
        ) : (
          <span className={`rounded px-0.5 ring-1 ${ATTRIBUTE_RING[def.attribute]} text-slate-300`}>
            {ATTRIBUTE_LABEL[def.attribute]}
          </span>
        )}
      </div>
      {enemy.affixId && !compact && (
        // 기세 (02 17.1): 이름만 보이고, 길게 누르거나 올리면 설명
        <span
          className="rounded bg-rose-900/80 px-1 text-[11px] leading-4 font-bold text-rose-100 ring-1 ring-rose-400/60"
          title={describeAffix(enemy.affixId, state.run?.act ?? 1, state.battle?.kind ?? 'normal')}
          data-affix={enemy.affixId}
        >
          {getAffix(enemy.affixId).name}
        </span>
      )}
      <HpBar hp={enemy.hp} maxHp={enemy.maxHp} shield={enemy.shield} compact={compact} />
      <StatusRow statuses={enemy.statuses} accel={enemy.accel} compact={compact} />
    </button>
  );
}
