// 전투 화면 (03 9.2). 위쪽 무대에 막별 배경을 깔고 적은 오른쪽 위, 파트너는 왼쪽 아래에서 마주 봄 (04 B1 배치 B).
// 그 아래 메모리 → 손패 → 턴 끝·더미
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  describeAffix,
  describeGoal,
  getLegalActions,
  previewAttack,
  previewIncoming,
  previewOverdraw,
  type Action,
  type AttackPreview,
  type CardInstance,
  type GameState,
  type IncomingPreview,
} from '../../core/index';
import { constants, getAffix, getCard, getEnemy } from '../../data/index';
import { CardView } from '../components/CardView';
import { ChosenCardBack } from '../components/CardBack';
import { EnemyView } from '../components/EnemyView';
import { Hand } from '../components/Hand';
import { MemoryGauge } from '../components/MemoryGauge';
import { PartnerView } from '../components/PartnerView';
import { startBattleIntro, stopBattleIntro, useBattleIntro } from '../battleIntro';
import { Screen } from '../components/Screen';
import { SettingsButton } from '../components/Settings';
import { enemyIndexAt, useCardPointer } from '../input/drag';
import { useDisplayState, useGame, useIsPlaying, type InfoTarget } from '../store';
import { battleBackground } from '../art/stage';
import { enemyLayout } from '../enemyBoxSize';
import type { PlaybackSpeed } from '../playback';
import type { PileKind } from '../pile';

type PlayAction = Extract<Action, { type: 'playCard' }>;

export interface BattleViewProps {
  state: GameState;
  /** 고른 카드 */
  selectedUid?: number | null;
  /** 낼 수 있는 카드인지 (없으면 모두 보통으로) */
  playable?: (card: CardInstance) => boolean;
  /** 대상으로 고를 수 있는 적 */
  targetable?: Set<number>;
  onEnemySelect?: (index: number) => void;
  onEvolve?: () => void;
  onRampage?: () => void;
  onCardPointerDown?: (card: CardInstance, e: React.PointerEvent) => void;
  /** 적과 파트너 사이 (내기 영역, 경고) */
  middle?: ReactNode;
  /** 맨 아래 오른쪽 (턴 끝 버튼) */
  footer?: ReactNode;
  /** 맨 위 오른쪽 (재생 속도) */
  headerRight?: ReactNode;
  headerRightExtra?: ReactNode;
  handRef?: React.Ref<HTMLDivElement>;
  /** 뽑을·버림·소멸 더미를 눌렀을 때 */
  onOpenPile?: (kind: PileKind) => void;
  /** 적·파트너·동료의 정보 창 열기 */
  onOpenInfo?: (target: InfoTarget) => void;
  /** 고른 카드를 냈을 때 적마다 받을 피해 */
  attackPreviews?: readonly AttackPreview[];
  /** 지금 턴을 끝내면 받을 피해 */
  incoming?: IncomingPreview | null;
}

function PileButton({
  kind,
  onOpen,
  children,
}: {
  kind: PileKind;
  onOpen?: (kind: PileKind) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-pile={kind}
      onClick={() => onOpen?.(kind)}
      className="-my-2 min-h-11 rounded-lg px-1.5 underline decoration-slate-600 underline-offset-4 active:bg-slate-800"
    >
      {children}
    </button>
  );
}

/**
 * 지금 턴을 끝내면 받을 피해 (실드·임시 HP를 뺀 값). 턴 끝 버튼 바로 옆에 둠:
 * 파트너 위에 두면 적이 셋일 때 적의 HP를 가리고, 카드를 고르면 내기 영역에 덮임
 */
function IncomingBadge({ incoming }: { incoming: IncomingPreview }) {
  const { hpLost, lethal } = incoming;
  return (
    <span
      data-testid="incoming"
      className={`flex flex-col items-center rounded-lg px-1.5 py-0.5 leading-tight whitespace-nowrap ${
        lethal ? 'bg-rose-600 text-white ring-1 ring-rose-200' : 'text-slate-300'
      }`}
    >
      <span>받을 피해</span>
      <b className={lethal ? '' : hpLost > 0 ? 'text-rose-300' : 'text-shield'}>
        {hpLost === 0 ? '모두 막음' : `${hpLost}${lethal ? ' 위험!' : ''}`}
      </b>
    </span>
  );
}

/** 무대 높이를 아직 모를 때(서버 렌더·첫 그림) 쓰는 값 (360×640 기준) */
const FIELD_DEFAULT_HEIGHT = 320;
const FIELD_DEFAULT_WIDTH = 360;

/** 요소 높이를 재서 돌려줌 (크기가 바뀌면 다시 잼) */
function useFieldSize(initial: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(initial);
  const [width, setWidth] = useState(FIELD_DEFAULT_WIDTH);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      setHeight(el.clientHeight);
      setWidth(el.clientWidth);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);
  return { ref, height, width };
}

/** 상태를 받아 그리기만 함 (테스트에서 바로 씀) */
export function BattleView({
  state,
  selectedUid = null,
  playable,
  targetable,
  onEnemySelect,
  onEvolve,
  onRampage,
  onCardPointerDown,
  middle,
  footer,
  headerRight,
  headerRightExtra,
  handRef,
  onOpenPile,
  onOpenInfo,
  attackPreviews,
  incoming,
}: BattleViewProps) {
  const battle = state.battle;
  const run = state.run;
  const {
    ref: fieldRef,
    height: fieldHeight,
    width: fieldWidth,
  } = useFieldSize(FIELD_DEFAULT_HEIGHT);
  const handRows = useHandRows(battle);
  const introRunning = useBattleIntro((s) => s.running);
  if (!battle || !run) return null;

  const enemyCount = battle.enemies.length;
  // 기세 (02 17.1): 조우의 모든 적이 같은 기세
  const battleAffix = battle.enemies.find((e) => e.affixId)?.affixId;
  // 적 칸 크기와 배치: 적 수·무대 크기로 정하고 보스는 더 크게 (../enemyBoxSize)
  const layout = enemyLayout(
    fieldWidth,
    fieldHeight,
    battle.enemies.map((e) => getEnemy(e.defId).tier === 'boss'),
  );
  return (
    <Screen>
      <div
        className="flex min-h-0 flex-1 flex-col overflow-y-auto [image-rendering:pixelated]"
        style={{
          backgroundImage: `url(${battleBackground(run.act)})`,
          backgroundSize: '100% auto',
          backgroundRepeat: 'no-repeat',
        }}
        data-testid="stage"
      >
        <div className="flex items-center justify-between px-4 pt-2 text-xs text-slate-300 [text-shadow:0_1px_0_#000]">
          <span>
            {run.act}막 ·{' '}
            {battle.kind === 'boss' ? '보스' : battle.kind === 'elite' ? '강적' : '전투'}
          </span>
          <span className="flex items-center gap-2">
            턴 {battle.turn}
            {headerRight}
            {headerRightExtra}
          </span>
        </div>
        {/* 기세와 전투 목표: 무대를 줄이지 않게 되도록 한 줄에 (안 들어가면 다음 줄로) */}
        {(battleAffix || battle.goal) && (
          <div className="flex flex-wrap justify-between gap-x-2 px-4 text-[11px] leading-tight [text-shadow:0_1px_0_#000]">
            {battleAffix && (
              <p className="text-rose-200" data-testid="battle-affix">
                기세 <b>{getAffix(battleAffix).name}</b>:{' '}
                {describeAffix(battleAffix, run.act, battle.kind)}
              </p>
            )}
            {battle.goal && (
              <p
                className={battle.goal.failed ? 'text-slate-400' : 'text-amber-200'}
                data-testid="battle-goal"
              >
                목표{' '}
                {battle.goal.failed ? (
                  <>
                    <s>{describeGoal(battle.goal.id, run.act)}</s> 놓침
                  </>
                ) : (
                  <>
                    <b>{describeGoal(battle.goal.id, run.act)}</b> +{constants.GOAL_BITS}비트
                  </>
                )}
              </p>
            )}
          </div>
        )}

        {/* 무대: 적은 오른쪽 위(왼쪽 적일수록 조금 아래로, 대각선), 파트너는 왼쪽 아래 */}
        {/* 무대 높이는 남는 만큼. 낮은 화면(568px 등)에서도 턴 끝 버튼이 화면 안에 있게 최소 높이는 작게 */}
        {/* 전투 목표가 다음 줄로 넘어가면(14px) 턴 끝 버튼이 밀리므로 그만큼 더 작게 */}
        {/* 전투 시작에 적이 오른쪽 밖에서 달려 들어오는 동안만 가로 넘침을 자름 (평소엔 행동 표시가 넘쳐도 보이게) */}
        <div
          ref={fieldRef}
          className={`relative ${battle.goal ? 'min-h-[206px]' : 'min-h-[220px]'} flex-1 ${introRunning ? 'overflow-x-clip' : ''}`}
          data-testid="field"
        >
          {/* 적 칸 사이와 아래의 빈 곳은 누르기가 뒤(파트너 줄)로 통과함 */}
          <div
            className="pointer-events-none absolute top-1 right-1 left-[20%] z-10 flex items-start justify-end gap-1 [&_button]:pointer-events-auto"
            data-testid="enemies"
          >
            {battle.enemies.map((_, i) => (
              <div
                key={i}
                className="min-w-0 flex-1"
                style={{
                  maxWidth: layout.sizes[i]! + 16,
                  transform: `translateY(${(enemyCount - 1 - i) * layout.stagger}px)`,
                }}
              >
                <EnemyView
                  state={state}
                  index={i}
                  size={layout.sizes[i]}
                  compact={layout.compact}
                  targetable={targetable?.has(i) ?? false}
                  onSelect={
                    targetable?.has(i) && onEnemySelect ? () => onEnemySelect(i) : undefined
                  }
                  onInfo={onOpenInfo && (() => onOpenInfo({ kind: 'enemy', index: i }))}
                  preview={attackPreviews?.find((p) => p.enemyIndex === i)}
                />
              </div>
            ))}
          </div>
          {/* 동료: 무대 왼쪽 위 빈 곳 (따로 줄을 두면 낮은 화면에서 턴 끝 버튼이 밀려남) */}
          {battle.companions.length > 0 && (
            <button
              type="button"
              className="absolute top-1 left-2 z-10 flex min-h-11 max-w-[22%] min-w-11 flex-col items-start gap-1"
              data-testid="companions"
              disabled={!onOpenInfo}
              onClick={() => onOpenInfo?.({ kind: 'companions' })}
            >
              <span className="text-xs text-lime-300">동료</span>
              {battle.companions.map((c) => (
                <span
                  key={c.uid}
                  className="max-w-full truncate rounded-full border border-lime-400 bg-lime-950/90 px-2 py-0.5 text-xs text-lime-200"
                >
                  {getCard(c.defId).name}
                </span>
              ))}
            </button>
          )}
          {/* 파트너 줄의 빈 곳은 누르기가 뒤(적)로 통과함 */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 [&_[data-testid=partner]>*]:pointer-events-auto">
            <PartnerView
              state={state}
              onEvolve={onEvolve}
              onRampage={onRampage}
              onInfo={onOpenInfo && (() => onOpenInfo({ kind: 'partner' }))}
            />
          </div>
          {/* 내기 영역·경고: 적 HP를 가리지 않게 무대 아래쪽(파트너 줄 위)에 겹쳐 뜸 */}
          <div
            className="pointer-events-none absolute inset-x-3 bottom-2 z-20 flex flex-col items-center rounded-xl [&:has(*)]:bg-slate-950/80 [&:has(*)]:p-2 [&_button]:pointer-events-auto"
            data-testid="middle"
          >
            {middle}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <MemoryGauge memory={battle.memory} maxMemory={run.maxMemory} />
          {/* 손패 칸: 평소 한 줄, 6장 이상이면 두 줄. 한 턴 안에서는 줄어들지 않아 카드를 내는 동안 무대가 출렁이지 않음 */}
          <div ref={handRef} className={handRows >= 2 ? 'min-h-[224px]' : undefined}>
            <Hand
              state={state}
              cards={battle.hand}
              playable={playable}
              selectedUid={selectedUid}
              onCardPointerDown={onCardPointerDown}
            />
          </div>
          <div className="flex items-center justify-between gap-2 px-4 pb-3 text-xs text-slate-400">
            {/* 누르면 그 더미가 열림 (보기 전용) */}
            <span data-testid="piles" className="flex items-center">
              <PileButton kind="draw" onOpen={onOpenPile}>
                <ChosenCardBack className="mr-1 inline-block h-4 w-3 align-[-3px]" />
                뽑을 {battle.drawPile.length}
              </PileButton>
              <PileButton kind="discard" onOpen={onOpenPile}>
                버림 {battle.discardPile.length}
              </PileButton>
              {battle.exhaustPile.length > 0 && (
                <PileButton kind="exhaust" onOpen={onOpenPile}>
                  소멸 {battle.exhaustPile.length}
                </PileButton>
              )}
            </span>
            <span className="ml-auto">{incoming && <IncomingBadge incoming={incoming} />}</span>
            {footer}
          </div>
        </div>
      </div>
    </Screen>
  );
}

const NEXT_SPEED: Record<PlaybackSpeed, PlaybackSpeed> = {
  normal: 'fast',
  fast: 'off',
  off: 'normal',
};
const SPEED_LABEL: Record<PlaybackSpeed, string> = {
  normal: '연출 ▶',
  fast: '연출 ▶▶',
  off: '연출 끔',
};

/** 이만큼 위로 끌어 놓으면 대상이 필요 없는 카드를 냄 (px, 손패 위쪽 기준) */
const DROP_ABOVE_HAND = 40;

export function BattleScreen() {
  const state = useDisplayState();
  const dispatch = useGame((s) => s.dispatch);
  const speed = useGame((s) => s.speed);
  const setSpeed = useGame((s) => s.setSpeed);
  const setPanel = useGame((s) => s.setPanel);
  const openBattleInfo = useGame((s) => s.openBattleInfo);
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [zoom, setZoom] = useState<CardInstance | null>(null);
  // 끄는 카드. 위치는 상태가 아니라 dragPos(ref)와 그림 요소의 transform으로 직접 바꿈
  // (손가락이 움직일 때마다 전투 화면 전체를 다시 그리지 않게)
  const [drag, setDrag] = useState<CardInstance | null>(null);
  const dragPos = useRef({ x: 0, y: 0 });
  const ghostRef = useRef<HTMLDivElement>(null);
  const [evolveArmed, setEvolveArmed] = useState(false);
  const handRef = useRef<HTMLDivElement>(null);

  const legal = useMemo(() => getLegalActions(state), [state]);
  // 재생 중의 상태는 행동 중간이라(이미 때린 적이 또 때리는 것으로 셈) 미리보기를 숨김
  const playing = useIsPlaying();
  const incoming = useMemo(() => (playing ? null : previewIncoming(state)), [state, playing]);
  const attackPreviews = useMemo(
    () => (playing || selectedUid === null ? [] : previewAttack(state, selectedUid)),
    [state, playing, selectedUid],
  );
  const playsOf = (uid: number): PlayAction[] =>
    legal.filter((a): a is PlayAction => a.type === 'playCard' && a.cardUid === uid);
  const playable = (card: CardInstance) => playsOf(card.uid).length > 0;
  const needsTarget = (uid: number) => playsOf(uid)[0]?.targetIndex !== undefined;

  const reset = () => {
    setSelectedUid(null);
    setEvolveArmed(false);
  };

  const play = (uid: number, targetIndex?: number) => {
    const action = playsOf(uid).find((a) => a.targetIndex === targetIndex);
    if (!action) return false;
    reset();
    dispatch(action);
    return true;
  };

  const onCardPointerDown = useCardPointer({
    onTap: (card) => {
      setEvolveArmed(false);
      if (!playable(card)) return;
      setSelectedUid((cur) => (cur === card.uid ? null : card.uid));
    },
    onLongPressStart: (card) => setZoom(card),
    onLongPressEnd: () => setZoom(null),
    canDrag: (card) => playable(card),
    onDragMove: (card, x, y) => {
      dragPos.current = { x, y };
      if (drag?.uid !== card.uid) {
        setSelectedUid(card.uid);
        setDrag(card);
      }
      moveGhost(ghostRef.current, x, y);
    },
    onDrop: (card, x, y) => {
      setDrag(null);
      if (needsTarget(card.uid)) {
        const target = enemyIndexAt(x, y);
        if (target !== null && play(card.uid, target)) return;
      } else {
        const handTop = handRef.current?.getBoundingClientRect().top ?? Infinity;
        if (y < handTop - DROP_ABOVE_HAND && play(card.uid)) return;
      }
      setSelectedUid(null);
    },
    onDragCancel: () => {
      setDrag(null);
      setSelectedUid(null);
    },
  });

  // 전투 시작 연출: 첫 턴에 이 화면이 열릴 때 한 번 (이어 하기로 중간 턴에 열면 하지 않음)
  useEffect(() => {
    const { state: real, speed: now } = useGame.getState();
    if ((real.battle?.turn ?? 0) <= 1) startBattleIntro(now);
    return stopBattleIntro;
  }, []);

  const battle = state.battle;
  if (!battle) return null;

  const selected = battle.hand.find((c) => c.uid === selectedUid) ?? null;
  const targetable = new Set(
    selected ? playsOf(selected.uid).flatMap((a) => a.targetIndex ?? []) : [],
  );
  const canEvolve = legal.some((a) => a.type === 'evolve');
  const evolveAccel = canEvolve ? previewOverdraw(state, 'evolve') : 0;
  const selectedAccel = selected ? previewOverdraw(state, { cardUid: selected.uid }) : 0;

  const onEvolve = canEvolve
    ? () => {
        // 당겨써야 하는 진화는 한 번 더 눌러야 함 (경고를 먼저 보여 줌)
        if (evolveAccel > 0 && !evolveArmed) {
          setSelectedUid(null);
          setEvolveArmed(true);
          return;
        }
        reset();
        dispatch({ type: 'evolve' });
      }
    : undefined;

  let middle: ReactNode = null;
  if (evolveArmed) {
    middle = <OverdrawWarning accel={evolveAccel} label="진화 버튼을 한 번 더 누르면 진화" />;
  } else if (selected && !drag) {
    middle = (
      <div className="flex w-full flex-col items-center gap-2">
        {selectedAccel > 0 && <OverdrawWarning accel={selectedAccel} />}
        {needsTarget(selected.uid) ? (
          <p className="text-sm text-sky-300">대상으로 삼을 적을 누르세요</p>
        ) : (
          <button
            type="button"
            data-testid="play-zone"
            onClick={() => play(selected.uid)}
            className="min-h-14 w-full max-w-xs rounded-xl border-2 border-dashed border-sky-400 text-sm font-bold text-sky-200 active:bg-sky-900"
          >
            여기를 눌러 내기
          </button>
        )}
      </div>
    );
  } else if (drag) {
    middle = (
      <div className="flex flex-col items-center gap-2">
        {selectedAccel > 0 && <OverdrawWarning accel={selectedAccel} />}
        <p className="text-sm text-sky-300">
          {needsTarget(drag.uid) ? '적 위에 놓으세요' : '위로 올려 놓으면 냄'}
        </p>
      </div>
    );
  }

  return (
    <div
      className="h-full"
      // 어디든 누르면 달려 들어오기를 건너뜀 (누른 것은 그대로 처리)
      onPointerDownCapture={stopBattleIntro}
      onPointerDown={(e) => {
        // 빈 곳을 누르면 고르기 취소
        if ((e.target as HTMLElement).closest('[data-card-uid],[data-enemy-index],button')) return;
        reset();
      }}
    >
      <BattleView
        state={state}
        selectedUid={selectedUid}
        playable={playable}
        targetable={targetable}
        onEnemySelect={(i) => selected && play(selected.uid, i)}
        onEvolve={onEvolve}
        onRampage={
          legal.some((a) => a.type === 'rampage')
            ? () => {
                reset();
                dispatch({ type: 'rampage' });
              }
            : undefined
        }
        onCardPointerDown={onCardPointerDown}
        handRef={handRef}
        onOpenPile={(kind) => {
          reset();
          setPanel(kind);
        }}
        onOpenInfo={(target) => {
          // 카드를 끄는 중에 다른 손가락으로 누른 것은 무시. 고른 카드는 그대로 둠 (보고 나서 이어서 내게)
          if (!drag) openBattleInfo(target);
        }}
        attackPreviews={attackPreviews}
        incoming={incoming}
        middle={middle}
        headerRight={
          <button
            type="button"
            data-testid="speed"
            onClick={() => setSpeed(NEXT_SPEED[speed])}
            className="-my-3 min-h-11 min-w-11 rounded-lg px-2 text-slate-300 active:bg-slate-800"
          >
            {SPEED_LABEL[speed]}
          </button>
        }
        headerRightExtra={<SettingsButton />}
        footer={
          <button
            type="button"
            data-testid="end-turn"
            onClick={() => {
              reset();
              dispatch({ type: 'endTurn' });
            }}
            className="min-h-11 rounded-xl bg-amber-600 px-5 text-sm font-bold text-white active:bg-amber-500"
          >
            턴 끝
          </button>
        }
      />
      {drag && (
        <div
          ref={(el) => {
            ghostRef.current = el;
            moveGhost(el, dragPos.current.x, dragPos.current.y);
          }}
          className="pointer-events-none fixed top-0 left-0 z-30 w-16"
        >
          <CardView defId={drag.defId} upgraded={drag.upgraded} state={state} cardUid={drag.uid} />
        </div>
      )}
      {battle.handChoice && (
        // 두 사람의 카드: 두 묶음 중 하나를 고름 (02 13.3)
        <div
          className="fixed inset-0 z-30 flex flex-col justify-center-safe gap-4 overflow-y-auto bg-slate-950/90 px-3"
          style={{
            // 상태 표시줄·홈 막대(안전 영역) 밖에 내용이 오게
            paddingTop: 'calc(env(safe-area-inset-top) + 1rem)',
            paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)',
          }}
          data-testid="hand-choice"
        >
          <p className="text-center text-sm text-sky-200">이번 턴에 쓸 묶음을 고르세요</p>
          {battle.handChoice.map((group, index) => (
            <button
              key={index}
              type="button"
              data-hand-group={index}
              onClick={() => dispatch({ type: 'chooseHandGroup', index })}
              className="rounded-xl border-2 border-slate-700 bg-slate-900 p-1.5 active:border-sky-400"
            >
              <span className="mb-2 block text-left text-xs text-slate-400">
                {index === 0 ? '다영의 카드' : '진의 카드'} ({group.length}장)
              </span>
              <span className="grid grid-cols-5 gap-1">
                {group.map((c) => (
                  <CardView key={c.uid} defId={c.defId} upgraded={c.upgraded} state={state} still />
                ))}
              </span>
            </button>
          ))}
        </div>
      )}
      {zoom && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/60">
          <CardView
            defId={zoom.defId}
            upgraded={zoom.upgraded}
            state={state}
            size="large"
            cardUid={zoom.uid}
          />
        </div>
      )}
    </div>
  );
}

/** 끄는 카드 그림을 손가락 위치로 (가운데 맞춤). 레이아웃을 다시 하지 않도록 transform만 씀 */
function moveGhost(el: HTMLDivElement | null, x: number, y: number) {
  if (el) el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
}

function OverdrawWarning({ accel, label }: { accel: number; label?: string }) {
  return (
    <div className="rounded-lg bg-rose-950 px-3 py-2 text-center text-sm text-rose-200">
      <b>당겨쓰기!</b> 턴을 끝내면 적 가속 +{accel}
      {label && <div className="mt-1 text-xs text-rose-300">{label}</div>}
    </div>
  );
}

/**
 * 손패 칸의 줄 수 (화면 배치만, 규칙 아님). 평소 1줄이라 남는 높이는 무대가 씀.
 * 손패가 6장 이상이 되면 2줄로 늘리고, 같은 전투의 같은 턴 안에서는 다시 줄이지 않음.
 */
function useHandRows(battle: GameState['battle']): number {
  const key = battle ? `${battle.encounterId}:${battle.turn}` : '';
  const now = battle && battle.hand.length > 5 ? 2 : 1;
  const [reserved, setReserved] = useState({ key, rows: now });
  if (reserved.key !== key || now > reserved.rows) {
    const next = { key, rows: reserved.key === key ? Math.max(reserved.rows, now) : now };
    setReserved(next);
    return next.rows;
  }
  return reserved.rows;
}
