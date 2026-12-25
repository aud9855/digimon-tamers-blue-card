// 02 3.5 카드 내기
import { constants, getCard } from '../../data/index';
import { cardFace, currentForm, hasKeyword, requireBattle } from '../helpers';
import { currentPassive, gaugeOf, nextChain, setGauge } from '../passive';
import { firstCardCostDelta, triggerChips } from '../chips';
import type { CardInstance, Effect, GameEvent, GameState } from '../types';
import { runEffects, shootFoxfire } from './effects';
import { allEnemiesDead, battleStopped, winBattle } from './outcome';

/** 효과 중에 target 'enemy'가 하나라도 있으면 대상이 필요 (조건 효과 안쪽 포함) */
export function effectsNeedTarget(effects: readonly Effect[]): boolean {
  return effects.some((e) => {
    if (e.op === 'damage' || e.op === 'applyStatus') return e.target === 'enemy';
    if (e.op === 'ifTargetWeakened') return true;
    if (
      e.op === 'ifStage' ||
      e.op === 'ifEvolvedThisTurn' ||
      e.op === 'ifPlayedThisTurn' ||
      e.op === 'ifDebt'
    ) {
      return effectsNeedTarget(e.then) || effectsNeedTarget(e.else ?? []);
    }
    if (e.op === 'ifNthCardThisTurn') return effectsNeedTarget(e.then);
    return false;
  });
}

export function cardNeedsTarget(card: CardInstance): boolean {
  return effectsNeedTarget(cardFace(card).effects);
}

/** 메모리를 cost만큼 써도 되는지 (02 3.6) */
export function canSpendMemory(state: GameState, cost: number): boolean {
  return requireBattle(state).memory - cost >= -constants.MAX_OVERDRAW;
}

/** 대상 없이 낼 수 있는지 (낼 수 있는 조건 중 대상을 뺀 것) */
/** 지금 이 카드를 낼 때의 비용 (그 턴에 처음 내는 카드 할인 포함, 02 12.3) */
export function cardCost(state: GameState, card: CardInstance): number {
  const base = cardFace(card).cost;
  const firstCard = requireBattle(state).cardsPlayedThisTurn === 0;
  return Math.max(0, base + (firstCard ? firstCardCostDelta(state) : 0));
}

export function isCardPlayable(state: GameState, card: CardInstance): boolean {
  if (state.phase !== 'battle') return false;
  if (hasKeyword(card, 'unplayable')) return false;
  // 동료 자리가 차 있으면 동료 카드를 낼 수 없음 (02 12.6)
  if (
    getCard(card.defId).type === 'companion' &&
    requireBattle(state).companions.length >= constants.COMPANION_SLOTS
  ) {
    return false;
  }
  return canSpendMemory(state, cardCost(state, card));
}

/** 과열은 공격 카드마다 열기, 연계는 번갈아 every장째부터 이을 때마다 여우불 */
function passiveOnCardPlayed(state: GameState, events: GameEvent[], card: CardInstance): void {
  const battle = requireBattle(state);
  const passive = currentPassive(state);
  const type = getCard(card.defId).type;
  if (passive?.heat && (type === 'attack' || type === 'signature')) {
    setGauge(state, events, gaugeOf(state) + passive.heat.perAttack);
  }
  const combo = passive?.combo;
  if (!combo) return;
  battle.chain = nextChain(battle.chain, type);
  events.push({ type: 'chainChanged', chain: { ...battle.chain } });
  if (battle.chain.length >= combo.every && !allEnemiesDead(state)) {
    events.push({ type: 'passiveTriggered', formId: currentForm(state).id });
    if (combo.shield) {
      battle.shield += combo.shield;
      events.push({ type: 'shieldGained', target: 'player', amount: combo.shield });
    }
    shootFoxfire(state, events, combo.shots + gaugeOf(state));
  }
}

/** 02 3.5 처리 순서 */
export function playCard(
  state: GameState,
  events: GameEvent[],
  cardUid: number,
  targetIndex: number | undefined,
): void {
  const battle = requireBattle(state);
  const handIndex = battle.hand.findIndex((c) => c.uid === cardUid);
  const card = battle.hand[handIndex];
  if (!card) throw new Error(`손패에 없는 카드: ${cardUid}`);
  const face = cardFace(card);
  // 이 카드를 처리하는 동안 이기면 필살기 마무리 (02 19.1)
  if (battle.goal && getCard(card.defId).type === 'signature') battle.goal.bySignature = true;

  // 1.
  battle.memory -= cardCost(state, card);
  events.push({ type: 'memoryChanged', memory: battle.memory });
  // 2.
  battle.hand.splice(handIndex, 1);
  events.push(
    targetIndex === undefined
      ? { type: 'cardPlayed', cardUid }
      : { type: 'cardPlayed', cardUid, targetIndex },
  );
  // 3. 패배하면 남은 처리를 모두 멈춤
  runEffects(state, events, face.effects, targetIndex === undefined ? {} : { targetIndex });
  if (battleStopped(state)) return;
  // 4. 동료는 동료 자리로 (02 12.6)
  if (getCard(card.defId).type === 'companion') {
    battle.companions.push(card);
    events.push({ type: 'cardMoved', cardUid, to: 'companion' });
  } else if (face.keywords?.includes('exhaust')) {
    battle.exhaustPile.push(card);
    events.push({ type: 'cardMoved', cardUid, to: 'exhaust' });
  } else {
    battle.discardPile.push(card);
    events.push({ type: 'cardMoved', cardUid, to: 'discard' });
  }
  battle.cardsPlayedThisTurn += 1;
  // 4와 5 사이: 형태 패시브 (02 18.2, 18.3)
  passiveOnCardPlayed(state, events, card);
  if (battleStopped(state)) return;
  // 5.
  triggerChips(state, events, 'onCardPlayed');
  if (battleStopped(state)) return;
  // 승리 (02 3.11)
  if (allEnemiesDead(state)) {
    winBattle(state, events);
    return;
  }
  delete battle.goal?.bySignature;
}
