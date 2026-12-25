// 형태 패시브 (02 18절): 지금 형태의 싸우는 법과, "열기만큼" 같은 비례 효과의 계산
import { currentForm, requireBattle } from './helpers';
import type {
  CardType,
  ComboChain,
  EnemyState,
  Effect,
  FormPassive,
  GameEvent,
  GameState,
  ScaleSource,
} from './types';

/** 지금 형태의 패시브 (전투 밖에서는 성장기) */
export function currentPassive(state: GameState): FormPassive | undefined {
  return currentForm(state).passive;
}

/** 게이지: 과열은 열기, 연계는 더해진 여우불, 한계 돌파는 지난 턴의 빚 (02 18.1). 옛 저장에는 없음 */
export function gaugeOf(state: GameState): number {
  return state.battle?.gauge ?? 0;
}

export function setGauge(state: GameState, events: GameEvent[], value: number): void {
  const battle = requireBattle(state);
  const next = Math.max(0, value);
  if (next === gaugeOf(state)) return;
  battle.gauge = next;
  events.push({ type: 'gaugeChanged', gauge: next });
}

/** 빚: 지금 모자란 메모리와 지난 턴에 당겨쓴 양 중 큰 것 (02 18.6) */
export function debtOf(state: GameState): number {
  const battle = requireBattle(state);
  const carried = currentPassive(state)?.debt ? gaugeOf(state) : 0;
  return Math.max(0, -battle.memory, carried);
}

/** 이 종류의 카드를 내면 연계가 어떻게 되는지: 앞 카드와 종류가 다르면 잇고, 같으면 1부터 (02 18.3) */
export function nextChain(chain: ComboChain | undefined, type: CardType): ComboChain {
  const attack = type === 'attack' || type === 'signature';
  return { length: chain && chain.attack !== attack ? chain.length + 1 : 1, attack };
}

/** 약점: 약화나 취약에 걸림 (02 18.5) */
export function isWeakened(enemy: EnemyState): boolean {
  return enemy.statuses.weak > 0 || enemy.statuses.vulnerable > 0;
}

function sourceValue(state: GameState, source: ScaleSource): number {
  const battle = requireBattle(state);
  switch (source) {
    case 'heat':
      return gaugeOf(state);
    case 'shield':
      return battle.shield;
    case 'strength':
      return Math.max(0, battle.statuses.strength);
    case 'debt':
      return debtOf(state);
    case 'cardsPlayed':
      return battle.cardsPlayedThisTurn;
  }
}

/** 비례까지 더한 효과의 양 (피해·실드) */
export function scaledAmount(
  state: GameState,
  effect: Extract<Effect, { op: 'damage' | 'shield' }>,
): number {
  const per = effect.amountPer;
  return effect.amount + (per ? Math.floor(sourceValue(state, per.source) * per.times) : 0);
}

/** 비례까지 더한 때리는 횟수 */
export function scaledHits(state: GameState, effect: Extract<Effect, { op: 'damage' }>): number {
  const per = effect.hitsPer;
  const extra = per ? Math.min(per.max, Math.floor(sourceValue(state, per.source) / per.every)) : 0;
  return (effect.hits ?? 1) + extra;
}

/** 여우불 효과가 쏘는 발 수 */
export function foxfireShots(state: GameState, effect: Extract<Effect, { op: 'foxfire' }>): number {
  return effect.count + (effect.perCard ? requireBattle(state).cardsPlayedThisTurn : 0);
}

/** 대상과 상관없이 hit마다 더해지는 피해: 열기와 빚 (02 18.2, 18.6) */
export function passiveHitBonus(state: GameState): number {
  const passive = currentPassive(state);
  if (!passive || !state.battle) return 0;
  return (
    (passive.heat ? passive.heat.damage * gaugeOf(state) : 0) +
    (passive.debt ? passive.debt.damage * debtOf(state) : 0)
  );
}

/** 약점인 적에게 hit마다 더해지는 피해 (02 18.5) */
export function preyBonus(state: GameState, enemy: EnemyState): number {
  const prey = currentPassive(state)?.prey;
  return prey && isWeakened(enemy) ? prey.damage : 0;
}
