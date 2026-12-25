// greedy: 03 7.1의 규칙을 위에서부터 처음 맞는 것으로 고름
import { enemyHitDamage, playerHitDamage } from '../../core/battle/damage';
import {
  currentPassive,
  foxfireShots,
  gaugeOf,
  isWeakened,
  nextChain,
  scaledAmount,
  scaledHits,
} from '../../core/passive';
import { cardFace, livingEnemyIndexes, stageIndex } from '../../core/helpers';
import {
  applyAction,
  describeIntent,
  getLegalActions,
  previewCardCost,
  previewEvolveCost,
  type Action,
  type CardInstance,
  type Effect,
  type GameState,
} from '../../core/index';
import { constants, getCard, getEnemy, getEvent } from '../../data/index';
import { estimateCardScore } from './cardValue';
import { mutationAction, type Policy, type PolicyContext } from './types';

// ── 카드 점수표 (봇 전용, 게임 데이터에 넣지 않음) ──
// 손으로 매긴 점수가 우선이고, 없는 카드(새 카드)는 효과에서 추정한 점수(cardValue.ts)를 씀.
// 보상·상점에 나오는 카드는 모두 여기에 있어야 함은 아님: 새 카드는 추정 점수로 시작하고,
// 밸런스 측정 뒤 필요하면 여기에 손 점수를 더해 보정함.
const CARD_SCORES: Record<string, number> = {
  strike: 1,
  guard: 1,
  fire_ball: 3,
  rock_breaker: 5,
  attack_plugin: 6,
  defense_plugin: 5,
  speed_plugin: 5,
  double_strike: 4,
  heavy_strike: 6,
  bite: 6,
  intimidate: 4,
  tackle: 5,
  hyper_wing: 6,
  charge: 6,
  recovery_floppy: 4,
  rage: 6,
  sweep: 6,
  counter_stance: 5,
  blue_card: 8,
  digital_hazard: 7,
  evo_resonance: 7,
  // 은세나
  diamond_storm: 3,
  card_slash: 5,
  quick_draw: 5,
  roundhouse: 5,
  fox_leaf: 5,
  feint: 4,
  triple_thrust: 4,
  combo_charge: 6,
  fox_fire: 6,
  focus: 6,
  mirror_guard: 5,
  card_storm: 7,
  perfect_hand: 7,
  queens_pride: 7,
  // 곽소룡
  bunny_blast: 3,
  terrier_tornado: 5,
  calm_guard: 5,
  analyze: 5,
  burst_fire: 5,
  shield_rush: 5,
  kung_fu: 5,
  gatling: 6,
  fortify: 5,
  counter_fire: 6,
  data_scan: 5,
  miracle_missile: 7,
  unshaken: 7,
  partner_bond: 7,
  // 동료
  juri: 6,
  kazu: 6,
  kenta: 6,
  calumon: 7,
  // 다영·진
  bada_boom: 3,
  night_of_fire: 5,
  two_hands: 5,
  prank: 4,
  street_fight: 5,
  hide: 4,
  team_up: 5,
  darkness_claw: 6,
  reckless: 5,
  store_power: 6,
  shared_dream: 6,
  double_impact: 7,
  fallen_wings: 8,
  promise: 7,
  bug_data: -10,
};
const UPGRADE_BONUS = 1;
/** 덱이 이 장수 이상이면 점수가 기준 아래인 카드는 건너뜀 */
const SKIP_DECK_SIZE = 20;
const SKIP_SCORE = 5;
/** 받을 피해가 지금 HP의 이 비율 이상이면 당겨써서라도 막음 */
const BLOCK_OVERDRAW_HP_RATIO = 0.3;

/** 보상·상점에 나오지 않는 카드(필살기·저주 등, pool 'none')는 예전처럼 손 점수가 없으면 0 */
function cardScore(defId: string, upgraded: boolean): number {
  const hand = CARD_SCORES[defId];
  const def = getCard(defId);
  const base = hand ?? (def.pool === 'none' ? 0 : estimateCardScore(def));
  return base + (upgraded ? UPGRADE_BONUS : 0);
}

// ── 효과 읽기 ──

/** 조건 효과를 지금 상태로 풀어 실제로 실행될 효과만 */
function resolveEffects(
  state: GameState,
  effects: readonly Effect[],
  use: { target?: number; cost?: number } = {},
): Effect[] {
  const battle = state.battle;
  if (!battle) return [];
  return effects.flatMap((e) => {
    if (e.op === 'ifStage') {
      return resolveEffects(
        state,
        stageIndex(battle.stage) >= stageIndex(e.min) ? e.then : (e.else ?? []),
        use,
      );
    }
    if (e.op === 'ifEvolvedThisTurn') {
      return resolveEffects(state, battle.evolvedThisTurn ? e.then : (e.else ?? []), use);
    }
    if (e.op === 'ifPlayedThisTurn') {
      // 지금 낸다면: 이 카드는 아직 세지 않은 값 (02 12.11)
      return resolveEffects(
        state,
        battle.cardsPlayedThisTurn >= e.min ? e.then : (e.else ?? []),
        use,
      );
    }
    if (e.op === 'ifNthCardThisTurn') {
      // 지금 낸다면 이 카드가 몇 번째인지
      return resolveEffects(state, battle.cardsPlayedThisTurn + 1 === e.n ? e.then : [], use);
    }
    if (e.op === 'ifTargetWeakened') {
      const enemy = use.target === undefined ? undefined : battle.enemies[use.target];
      const met = enemy !== undefined && isWeakened(enemy);
      return resolveEffects(state, met ? e.then : (e.else ?? []), use);
    }
    if (e.op === 'ifDebt') {
      const met = battle.memory - (use.cost ?? 0) < 0;
      return resolveEffects(state, met ? e.then : (e.else ?? []), use);
    }
    return [e];
  });
}

function effectsOf(state: GameState, card: CardInstance, target?: number): Effect[] {
  return resolveEffects(state, cardFace(card).effects, {
    cost: costOf(state, card),
    ...(target === undefined ? {} : { target }),
  });
}

/** 예상 피해 합 (대상 하나 기준, allEnemies는 모두 더함) */
function expectedDamage(state: GameState, card: CardInstance, targetIndex: number | undefined) {
  const battle = state.battle;
  if (!battle) return 0;
  const living = livingEnemyIndexes(battle);
  let total = 0;
  const combo = currentPassive(state)?.combo;
  // 이 카드로 연계가 터지면 여우불까지 (02 18.3)
  let shots =
    combo && nextChain(battle.chain, getCard(card.defId).type).length >= combo.every
      ? combo.shots + gaugeOf(state)
      : 0;
  for (const e of effectsOf(state, card, targetIndex)) {
    if (e.op === 'foxfire') shots += foxfireShots(state, e);
    if (e.op !== 'damage') continue;
    const hits = scaledHits(state, e);
    const targets =
      e.target === 'allEnemies'
        ? living
        : e.target === 'enemy'
          ? targetIndex === undefined
            ? []
            : [targetIndex]
          : living.slice(0, 1);
    for (const t of targets) {
      const enemy = battle.enemies[t];
      const extra = enemy && isWeakened(enemy) ? (e.vsWeakened ?? 0) : 0;
      total += playerHitDamage(state, scaledAmount(state, e) + extra, t).damage * hits;
    }
  }
  const first = living[0];
  if (combo && shots > 0 && first !== undefined) {
    total += playerHitDamage(state, combo.damage, first).damage * shots;
  }
  return total;
}

function shieldAmount(state: GameState, card: CardInstance): number {
  return effectsOf(state, card).reduce(
    (s, e) => s + (e.op === 'shield' ? scaledAmount(state, e) : 0),
    0,
  );
}

function isAttackCard(card: CardInstance): boolean {
  const type = getCard(card.defId).type;
  return type === 'attack' || type === 'signature';
}

function cardOf(state: GameState, uid: number): CardInstance | undefined {
  return state.battle?.hand.find((c) => c.uid === uid);
}

/** 지금 낼 때의 비용 (처음 내는 카드 할인 포함, core가 계산) */
function costOf(state: GameState, card: CardInstance): number {
  return previewCardCost(state, card.uid) ?? cardFace(card).cost;
}

/** 이번 적 턴에 받을 피해 (인텐트 합 - 실드 - 임시 HP) */
function incomingDamage(state: GameState): number {
  const battle = state.battle;
  if (!battle) return 0;
  let total = 0;
  for (const i of livingEnemyIndexes(battle)) {
    const intent = describeIntent(state, i);
    if (intent.damage !== undefined) total += intent.damage * (intent.hits ?? 1);
  }
  return total - battle.shield - battle.tempHp;
}

type PlayAction = Extract<Action, { type: 'playCard' }>;

function playActions(legal: Action[]): PlayAction[] {
  return legal.filter((a): a is PlayAction => a.type === 'playCard');
}

// ── 1. 끝낼 수 있으면 끝냄 ──

/** 공격 카드를 피해가 큰 순으로 당겨쓰기까지 써서 모두 죽일 수 있으면 그 첫 행동 */
function findLethal(state: GameState, legal: Action[]): Action | null {
  const battle = state.battle;
  if (!battle) return null;
  // 빠른 걸러내기: 낼 수 있는 공격 카드의 피해를 다 더해도 모자라면 시험하지 않음
  const needed = battle.enemies.reduce((s, e) => s + (e.alive ? e.hp + e.shield : 0), 0);
  const attacks = playActions(legal).filter((a) => {
    const card = cardOf(state, a.cardUid);
    return card !== undefined && isAttackCard(card);
  });
  const bound = attacks.reduce((s, a) => {
    const card = cardOf(state, a.cardUid);
    return s + (card ? expectedDamage(state, card, a.targetIndex) : 0);
  }, 0);
  if (bound < needed) return null;

  let sim = state;
  let first: Action | null = null;
  for (let step = 0; step < 20; step++) {
    if (sim.phase !== 'battle') return sim.phase === 'runLost' ? null : first;
    const options = playActions(getLegalActions(sim)).filter((a) => {
      const card = cardOf(sim, a.cardUid);
      return card !== undefined && isAttackCard(card);
    });
    let best: PlayAction | null = null;
    let bestDamage = 0;
    for (const a of options) {
      const card = cardOf(sim, a.cardUid);
      if (!card) continue;
      const enemy = a.targetIndex === undefined ? undefined : sim.battle?.enemies[a.targetIndex];
      const raw = expectedDamage(sim, card, a.targetIndex);
      const dmg = enemy ? Math.min(raw, enemy.hp + enemy.shield) : raw;
      if (dmg > bestDamage) {
        best = a;
        bestDamage = dmg;
      }
    }
    if (!best) return null;
    first ??= best;
    sim = applyAction(sim, best).state;
  }
  return null;
}

// ── 대상 고르기 (03 7.1의 5번) ──

function chooseTarget(state: GameState, card: CardInstance, options: PlayAction[]): PlayAction {
  const battle = state.battle;
  const fallback = options[0];
  if (!battle || !fallback) throw new Error('대상이 없습니다');
  if (options.length === 1 || fallback.targetIndex === undefined) return fallback;
  const killable = options.find((a) => {
    const enemy = a.targetIndex === undefined ? undefined : battle.enemies[a.targetIndex];
    return (
      enemy !== undefined && expectedDamage(state, card, a.targetIndex) >= enemy.hp + enemy.shield
    );
  });
  if (killable) return killable;
  let best: PlayAction | null = null;
  let bestIntent = 0;
  for (const a of options) {
    if (a.targetIndex === undefined) continue;
    const intent = describeIntent(state, a.targetIndex);
    const dmg = (intent.damage ?? 0) * (intent.hits ?? 1);
    if (dmg > bestIntent) {
      best = a;
      bestIntent = dmg;
    }
  }
  if (best) return best;
  return options.reduce((low, a) => {
    const hp = (i: number | undefined) =>
      i === undefined ? Infinity : (battle.enemies[i]?.hp ?? 0);
    return hp(a.targetIndex) < hp(low.targetIndex) ? a : low;
  });
}

/** 카드마다 행동을 묶음 (대상이 여러 개면 하나로) */
function groupByCard(actions: PlayAction[]): Map<number, PlayAction[]> {
  const map = new Map<number, PlayAction[]>();
  for (const a of actions) map.set(a.cardUid, [...(map.get(a.cardUid) ?? []), a]);
  return map;
}

// ── 전투 ──

function battleAction(state: GameState, legal: Action[], ctx: PolicyContext): Action {
  const battle = state.battle;
  if (!battle) throw new Error('전투가 없습니다');
  const run = state.run;
  if (!run) throw new Error('런이 없습니다');

  // 0. 두 사람의 카드: 카드 점수 합이 큰 묶음 (03 7.1)
  if (battle.handChoice) {
    const scores = battle.handChoice.map((g) =>
      g.reduce((s, c) => s + cardScore(c.defId, c.upgraded), 0),
    );
    const best = scores.indexOf(Math.max(...scores));
    return { type: 'chooseHandGroup', index: best };
  }

  // 1. 끝낼 수 있으면 끝냄
  const lethal = findLethal(state, legal);
  if (lethal) return lethal;

  // 1-1. 폭주 진화: 할 수 있으면 함 (02 13.2, HP가 위험할 때만 조건이 맞음)
  if (legal.some((a) => a.type === 'rampage')) return { type: 'rampage' };

  // 2. 진화 (당겨쓰지 않고)
  const evolveCost = previewEvolveCost(state);
  const evolveAllowed = ctx.evolve === 'asap' || (ctx.evolve === 'turn2' && battle.turn >= 2);
  if (evolveAllowed && evolveCost !== null && evolveCost <= battle.memory) {
    return { type: 'evolve' };
  }

  const byCard = groupByCard(playActions(legal));
  const affordable = (card: CardInstance) => costOf(state, card) <= battle.memory;

  // 3. 막기
  const incoming = incomingDamage(state);
  if (incoming > 0) {
    const allowOverdraw = incoming >= run.hp * BLOCK_OVERDRAW_HP_RATIO;
    let best: { card: CardInstance; options: PlayAction[] } | null = null;
    let bestShield = 0;
    for (const [uid, options] of byCard) {
      const card = cardOf(state, uid);
      if (!card || (!allowOverdraw && !affordable(card))) continue;
      const shield = shieldAmount(state, card);
      if (shield > bestShield) {
        best = { card, options };
        bestShield = shield;
      }
    }
    if (best) return chooseTarget(state, best.card, best.options);
  }

  // 4. 준비 카드: 비용 0, 뽑기, 힘, 동료, 비용보다 많은 메모리, 적 약화·취약 (당겨쓰지 않고)
  for (const [uid, options] of byCard) {
    const card = cardOf(state, uid);
    if (!card || !affordable(card)) continue;
    const effects = effectsOf(state, card);
    const isPrep =
      getCard(card.defId).type === 'companion' ||
      costOf(state, card) === 0 ||
      effects.some(
        (e) =>
          e.op === 'draw' ||
          e.op === 'gainFoxfire' ||
          e.op === 'gainHeat' ||
          (e.op === 'applyStatus' && e.status === 'strength') ||
          (e.op === 'gainMemory' && e.amount > costOf(state, card)) ||
          (e.op === 'applyStatus' &&
            (e.target === 'enemy' || e.target === 'allEnemies') &&
            (e.status === 'weak' || e.status === 'vulnerable')),
      );
    if (isPrep) return chooseTarget(state, card, options);
  }

  // 4-1. 요새: 다음 턴에도 남으니 받을 피해보다 넉넉히 쌓음 (02 18.4)
  const keepsShield = (currentPassive(state)?.shieldKeepPct ?? 0) > 0;
  if (keepsShield && incoming > -SHIELD_SPARE) {
    const stack = bestShieldPlay(state, byCard);
    if (stack) return stack;
  }

  // 5. 공격: (예상 피해 ÷ max(비용, 1))이 가장 큰 것
  let bestAttack: PlayAction | null = null;
  let bestValue = 0;
  for (const [uid, options] of byCard) {
    const card = cardOf(state, uid);
    if (!card || !affordable(card) || !isAttackCard(card)) continue;
    if (holdForHeat(state, card)) continue;
    const action = chooseTarget(state, card, options);
    const value =
      expectedDamage(state, card, action.targetIndex) / Math.max(costOf(state, card), 1);
    if (value > bestValue) {
      bestAttack = action;
      bestValue = value;
    }
  }
  if (bestAttack) return bestAttack;

  // 5-0. 과열을 피해 공격을 멈췄으면 남은 메모리로 막음 (02 18.2)
  if (currentPassive(state)?.heat) {
    const rest = bestShieldPlay(state, byCard);
    if (rest) return rest;
  }

  // 5-0-1. 한계 돌파: 견딜 만하면 당겨써서 공격 (02 18.6)
  const overdrawn = debtAction(state, byCard);
  if (overdrawn) return overdrawn;

  // 5-1. 회복: 잃은 HP가 회복량 이상이면 당겨쓰지 않고 냄
  for (const [uid, options] of byCard) {
    const card = cardOf(state, uid);
    if (!card || !affordable(card)) continue;
    const heal = effectsOf(state, card).reduce((h, e) => h + (e.op === 'heal' ? e.amount : 0), 0);
    if (heal > 0 && run.maxHp - run.hp >= heal) return chooseTarget(state, card, options);
  }

  // 6. 마무리: 당겨써서라도 낸 공격 하나로 적 하나를 쓰러뜨릴 수 있으면 냄
  //      (쓰러뜨린 적은 가속을 받지 않음). 비용이 가장 적은 것
  let finisher: PlayAction | null = null;
  let finisherCost = Infinity;
  for (const options of byCard.values()) {
    for (const a of options) {
      const card = cardOf(state, a.cardUid);
      if (!card || !isAttackCard(card) || a.targetIndex === undefined) continue;
      const enemy = battle.enemies[a.targetIndex];
      if (!enemy || expectedDamage(state, card, a.targetIndex) < enemy.hp + enemy.shield) continue;
      if (costOf(state, card) < finisherCost) {
        finisher = a;
        finisherCost = costOf(state, card);
      }
    }
  }
  if (finisher) return finisher;

  // 7. 턴 끝
  return { type: 'endTurn' };
}

/** 요새: 받을 피해보다 이만큼 더 쌓을 때까지 실드를 먼저 */
const SHIELD_SPARE = 16;

/** 당겨쓰지 않고 낼 수 있는 카드 중 비용당 실드가 가장 큰 것 */
function bestShieldPlay(state: GameState, byCard: Map<number, PlayAction[]>): PlayAction | null {
  const battle = state.battle;
  if (!battle) return null;
  let best: PlayAction | null = null;
  let bestValue = 0;
  for (const [uid, options] of byCard) {
    const card = cardOf(state, uid);
    if (!card || costOf(state, card) > battle.memory) continue;
    const value = shieldAmount(state, card) / Math.max(costOf(state, card), 1);
    if (value > bestValue) {
      best = chooseTarget(state, card, options);
      bestValue = value;
    }
  }
  return best;
}

/** 열기를 다 쓰는 기술은 열기가 이만큼 모인 뒤에 */
const HEAT_TO_RELEASE = 3;
/** 한도에 걸렸을 때 이번 턴에 더 낼 공격이 이 비용 이하면 멈추고 다음 턴에 몰아침 */
const HEAT_HOLD_COST = 2;

/** 오유민: 이 공격을 지금 내지 않고 아낄지 (02 18.2) */
function holdForHeat(state: GameState, card: CardInstance): boolean {
  const battle = state.battle;
  const heat = currentPassive(state)?.heat;
  if (!battle || !heat) return false;
  const effects = effectsOf(state, card);
  const now = gaugeOf(state);
  if (effects.some((e) => e.op === 'clearHeat')) return now < HEAT_TO_RELEASE;
  // 넘쳐도 잃는 것이 없거나 식지 않는 형태는 그대로 공격
  if (heat.burnHp === 0 || heat.coolTo === undefined) return false;
  const gain = effects.reduce((n, e) => n + (e.op === 'gainHeat' ? e.amount : 0), heat.perAttack);
  // 이미 넘쳤으면 끝까지, 턴을 한도에서 시작했으면 몰아침
  if (now > heat.limit || now + gain <= heat.limit || battle.cardsPlayedThisTurn === 0) {
    return false;
  }
  const attackCost = battle.hand
    .filter((c) => isAttackCard(c) && costOf(state, c) <= battle.memory)
    .reduce((n, c) => n + costOf(state, c), 0);
  return Math.min(attackCost, battle.memory) <= HEAT_HOLD_COST;
}

/** 당겨쓴 뒤 받을 피해가 HP의 이 비율 아래면 당겨쓰기를 감수.
 *  음수: 실드로 다 막고도 남을 때만 (가속은 적이 공격할 때까지 남으므로 여유를 둠) */
const DEBT_HP_RATIO = -0.1;

/** 이재익: 메모리를 되돌리는 카드 먼저, 없으면 당겨써서 가장 센 공격 */
function debtAction(state: GameState, byCard: Map<number, PlayAction[]>): PlayAction | null {
  const battle = state.battle;
  const run = state.run;
  if (!battle || !run || !currentPassive(state)?.debt) return null;
  // 지난 턴의 빚 보너스가 남은 턴에는 적을 쓰러뜨릴 때(6번)가 아니면 새로 지지 않음
  const carried = gaugeOf(state) > 0;
  let best: PlayAction | null = null;
  let bestValue = 0;
  for (const [uid, options] of byCard) {
    const card = cardOf(state, uid);
    if (!card) continue;
    const cost = costOf(state, card);
    const effects = effectsOf(state, card);
    const repay = effects.reduce((s, e) => s + (e.op === 'gainMemory' ? e.amount : 0), 0);
    if (repay > cost) return chooseTarget(state, card, options);
    if (carried || !isAttackCard(card)) continue;
    const debt = Math.max(0, cost - battle.memory);
    if (incomingWithAccel(state, debt) > run.hp * DEBT_HP_RATIO) continue;
    const action = chooseTarget(state, card, options);
    const value = expectedDamage(state, card, action.targetIndex) / Math.max(cost, 1);
    if (value > bestValue) {
      best = action;
      bestValue = value;
    }
  }
  return best;
}

/** 빚 debt로 턴을 끝냈을 때 잃을 HP */
function incomingWithAccel(state: GameState, debt: number): number {
  const battle = state.battle;
  if (!battle) return 0;
  // 가속만 더한 얕은 복사본에서 실제 공식으로 셈
  const enemies = battle.enemies.map((e) => ({ ...e, accel: e.accel + debt }));
  const sim: GameState = { ...state, battle: { ...battle, enemies } };
  let total = 0;
  for (const i of livingEnemyIndexes(battle)) {
    const enemy = enemies[i];
    if (!enemy) continue;
    const move = getEnemy(enemy.defId).moves.find((m) => m.id === enemy.intentMoveId);
    for (const e of move?.effects ?? []) {
      if (e.op === 'attack') total += enemyHitDamage(sim, e.amount, i).damage * (e.hits ?? 1);
    }
  }
  return total - battle.shield - battle.tempHp;
}

/** 은세나: 이번 턴에 낼 카드는 그대로 두고, 공격과 스킬이 번갈아 나가게 순서만 바꿈 (02 18.3) */
function chainOrder(state: GameState, legal: Action[], base: Action, ctx: PolicyContext): Action {
  const battle = state.battle;
  if (!battle || !currentPassive(state)?.combo || base.type !== 'playCard') return base;
  // 지금 손패에서 이번 턴에 낼 카드: 원래 순서로 끝까지 해 봄
  const inHand = new Set(battle.hand.map((c) => c.uid));
  const plan: { attack: boolean; action: PlayAction }[] = [];
  let sim = state;
  for (let step = 0; step < 30; step++) {
    const next = step === 0 ? base : battleAction(sim, getLegalActions(sim), ctx);
    if (next.type === 'endTurn') break;
    if (next.type === 'playCard' && inHand.has(next.cardUid)) {
      const card = cardOf(sim, next.cardUid);
      if (card) plan.push({ attack: isAttackCard(card), action: next });
    }
    sim = applyAction(sim, next).state;
    // 이번 턴에 이기면 순서를 바꾸지 않음
    if (sim.phase !== 'battle') return base;
    if (sim.battle?.handChoice) break;
  }
  const attacks = plan.filter((p) => p.attack).length;
  // 이어야 할 종류. 첫 카드면 더 많은 종류로 시작
  const want = battle.chain
    ? !battle.chain.attack
    : attacks * 2 === plan.length
      ? plan[0]?.attack
      : attacks * 2 > plan.length;
  for (const p of plan) {
    if (p.attack !== want) continue;
    const card = cardOf(state, p.action.cardUid);
    if (!card || costOf(state, card) > battle.memory) continue;
    const options = playActions(legal).filter((a) => a.cardUid === p.action.cardUid);
    if (options.length > 0) return chooseTarget(state, card, options);
  }
  return base;
}

// ── 전투 밖 ──

// 보스 칩 하나만 가진 판의 봇 승률 평균이 높은 순서 (docs/balance/M2.md 확장 4차)
const BOSS_CHIP_PRIORITY = [
  'battle_analyzer',
  'barrier_program',
  'digisoul_amp',
  'resonance_core',
  'wide_reader',
  'wild_instinct',
  'evo_accelerator',
  'overclock',
];

const MAP_PRIORITY_LOW_HP = ['rest', 'event', 'shop', 'treasure', 'battle', 'elite', 'boss'];
const MAP_PRIORITY_HIGH_HP = ['elite', 'treasure', 'battle', 'event', 'shop', 'rest', 'boss'];
const MAP_PRIORITY_MID_HP = ['treasure', 'battle', 'event', 'shop', 'rest', 'elite', 'boss'];

function mapAction(state: GameState, legal: Action[]): Action {
  const run = state.run;
  if (!run) throw new Error('런이 없습니다');
  const ratio = run.hp / run.maxHp;
  const order =
    ratio < 0.5 ? MAP_PRIORITY_LOW_HP : ratio >= 0.7 ? MAP_PRIORITY_HIGH_HP : MAP_PRIORITY_MID_HP;
  let best: Action | null = null;
  let bestRank = Infinity;
  for (const a of legal) {
    if (a.type !== 'chooseNode') continue;
    const node = run.map.nodes.find((n) => n.id === a.nodeId);
    const rank = node ? order.indexOf(node.type) : Infinity;
    if (rank < bestRank) {
      best = a;
      bestRank = rank;
    }
  }
  if (!best) throw new Error('갈 칸이 없습니다');
  return best;
}

function rewardAction(state: GameState): Action {
  const run = state.run;
  const offer = state.pending?.kind === 'reward' ? state.pending.offers[0] : undefined;
  if (!run || !offer || offer.cards.length === 0) return { type: 'skipCards' };
  let bestIndex = 0;
  let bestScore = -Infinity;
  offer.cards.forEach((c, i) => {
    const score = cardScore(c.defId, c.upgraded);
    if (score > bestScore) {
      bestIndex = i;
      bestScore = score;
    }
  });
  if (run.deck.length >= SKIP_DECK_SIZE && bestScore < SKIP_SCORE) return { type: 'skipCards' };
  return { type: 'pickCard', index: bestIndex };
}

function shopAction(state: GameState, legal: Action[]): Action {
  const run = state.run;
  if (!run || state.pending?.kind !== 'shop') return { type: 'proceed' };
  const shop = state.pending;
  // 살 수 있으면 점수가 가장 높은 카드 1장 (상점 한 곳에서 한 장)
  const boughtCard = shop.cards.some((c) => c.sold);
  if (!boughtCard) {
    let best: Action | null = null;
    let bestScore = -Infinity;
    for (const a of legal) {
      if (a.type !== 'shopBuyCard') continue;
      const item = shop.cards[a.index];
      const score = item ? cardScore(item.defId, false) : -Infinity;
      if (score > bestScore) {
        best = a;
        bestScore = score;
      }
    }
    if (best) return best;
  }
  // 남으면 타격 지우기
  const strike = run.deck.find((c) => c.defId === 'strike');
  if (strike && legal.some((a) => a.type === 'shopRemoveCard' && a.cardUid === strike.uid)) {
    return { type: 'shopRemoveCard', cardUid: strike.uid };
  }
  return { type: 'proceed' };
}

function restAction(state: GameState, legal: Action[]): Action {
  const run = state.run;
  if (!run) throw new Error('런이 없습니다');
  if (run.hp / run.maxHp < 0.6) return { type: 'restHeal' };
  let best: Action = { type: 'restHeal' };
  let bestScore = -Infinity;
  for (const a of legal) {
    if (a.type !== 'restUpgrade') continue;
    const card = run.deck.find((c) => c.uid === a.cardUid);
    const score = card ? cardScore(card.defId, false) : -Infinity;
    if (score > bestScore) {
      best = a;
      bestScore = score;
    }
  }
  return best;
}

/** 이벤트 효과의 카드 고르기 (02 14.2): 지우기는 점수가 가장 낮은 카드, 강화는 가장 높은 카드 */
function eventCardAction(state: GameState, legal: Action[]): Action {
  const run = state.run;
  if (!run || state.pending?.kind !== 'eventCard') throw new Error('카드 고르기 중이 아닙니다');
  const sign = state.pending.mode === 'remove' ? -1 : 1;
  let best: Action | null = null;
  let bestScore = -Infinity;
  for (const a of legal) {
    if (a.type !== 'eventPickCard') continue;
    const card = run.deck.find((c) => c.uid === a.cardUid);
    const score = card ? sign * cardScore(card.defId, card.upgraded) : -Infinity;
    if (score > bestScore) {
      best = a;
      bestScore = score;
    }
  }
  if (!best) throw new Error('고를 카드가 없습니다');
  return best;
}

function eventAction(state: GameState, legal: Action[]): Action {
  if (state.pending?.kind === 'eventCard') return eventCardAction(state, legal);
  const run = state.run;
  if (!run || state.pending?.kind !== 'event') return legal[0] ?? { type: 'proceed' };
  const event = getEvent(state.pending.eventId);
  if (run.hp / run.maxHp < 0.3) {
    const safe = event.choices.findIndex((c) => !c.effects.some((e) => e.op === 'loseHp'));
    if (safe >= 0) return { type: 'eventChoose', index: safe };
  }
  return { type: 'eventChoose', index: 0 };
}

export const greedyPolicy: Policy = (state, legal, ctx) => {
  switch (state.phase) {
    case 'title':
      return ctx.hazard > 0
        ? { type: 'startRun', tamerId: ctx.tamerId, hazard: ctx.hazard }
        : { type: 'startRun', tamerId: ctx.tamerId };
    case 'battle':
      return chainOrder(state, legal, battleAction(state, legal, ctx), ctx);
    case 'map':
      return mapAction(state, legal);
    case 'reward':
      return rewardAction(state);
    case 'shop':
      return shopAction(state, legal);
    case 'rest':
      return restAction(state, legal);
    case 'event':
      return eventAction(state, legal);
    case 'startChip':
      // 시작 칩: 카드 리더(첫 턴 2장 뽑기)를 고름 (03 7.1)
      return { type: 'chooseStartChip', index: 0 };
    case 'mutation':
      return mutationAction(state, ctx);
    case 'actClear': {
      // 형태 특성: 날카로운 이빨(공격력 +1)을 먼저 고름 (03 7.1)
      const sharp = constants.FORM_TRAITS.indexOf('sharp');
      const choose = legal.find((a) => a.type === 'chooseFormTrait' && a.index === sharp);
      if (choose) return choose;
      // 보스 칩: 정해 둔 순서로 고름 (02 17.2)
      const pending = state.pending;
      if (pending?.kind === 'actClear' && pending.bossChipIds?.length) {
        const ids = pending.bossChipIds;
        const rank = (id: string) => {
          const r = BOSS_CHIP_PRIORITY.indexOf(id);
          return r < 0 ? Infinity : r;
        };
        let best = 0;
        ids.forEach((id, i) => {
          if (rank(id) < rank(ids[best] ?? '')) best = i;
        });
        return { type: 'chooseBossChip', index: best };
      }
      return legal[0] ?? { type: 'proceed' };
    }
    default: {
      const first = legal[0];
      if (!first) throw new Error(`'${state.phase}'에서 할 수 있는 행동이 없습니다`);
      return first;
    }
  }
};
