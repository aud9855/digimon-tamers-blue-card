// 02 4.3 효과 실행 (카드와 칩이 함께 씀)
import { livingEnemyIndexes, requireBattle, stageIndex, unreachable } from '../helpers';
import { nextInt } from '../rng';
import type { Effect, GameEvent, GameState, StatusId, Who } from '../types';
import {
  currentPassive,
  foxfireShots,
  gaugeOf,
  isWeakened,
  scaledAmount,
  scaledHits,
  setGauge,
} from '../passive';
import { heal, hitEnemy, loseHp } from './damage';
import { allEnemiesDead, battleStopped } from './outcome';
import { createTempCards, drawCards } from './piles';

export interface EffectContext {
  /** 카드가 지정한 적 ('enemy' 대상 효과에 씀) */
  targetIndex?: number;
}

/** 02 3.5 "효과 실행 중 규칙": 패배를 먼저, 그다음 적이 모두 죽었는지 봅니다 */
function mustStop(state: GameState): boolean {
  return battleStopped(state) || allEnemiesDead(state);
}

/** 효과를 적힌 순서대로 실행합니다. 패배하거나 적이 모두 죽으면 남은 효과를 건너뜁니다 */
export function runEffects(
  state: GameState,
  events: GameEvent[],
  effects: readonly Effect[],
  ctx: EffectContext,
): void {
  for (const effect of effects) {
    if (mustStop(state)) return;
    runEffect(state, events, effect, ctx);
  }
}

function runEffect(state: GameState, events: GameEvent[], effect: Effect, ctx: EffectContext) {
  const battle = requireBattle(state);
  switch (effect.op) {
    case 'damage':
      runDamage(state, events, effect, ctx);
      return;
    case 'shield': {
      const amount = scaledAmount(state, effect);
      battle.shield += amount;
      events.push({ type: 'shieldGained', target: 'player', amount });
      return;
    }
    case 'draw':
      drawCards(state, events, effect.count);
      return;
    case 'gainMemory':
      battle.memory += effect.amount;
      events.push({ type: 'memoryChanged', memory: battle.memory });
      return;
    case 'heal':
      heal(state, events, effect.amount);
      return;
    case 'loseHp':
      loseHp(state, events, effect.amount);
      return;
    case 'applyStatus':
      if (effect.target === 'self') {
        applyStatus(state, events, 'player', effect.status, effect.amount);
      } else if (effect.target === 'enemy') {
        const i = ctx.targetIndex;
        // 죽은 적을 대상으로 하는 남은 효과는 건너뜁니다 (02 3.5)
        if (i !== undefined && battle.enemies[i]?.alive) {
          applyStatus(state, events, i, effect.status, effect.amount);
        }
      } else {
        for (const i of livingEnemyIndexes(battle)) {
          applyStatus(state, events, i, effect.status, effect.amount);
        }
      }
      return;
    case 'freeEvolve':
      battle.freeEvolve = true;
      return;
    case 'addCard':
      createTempCards(state, events, effect.cardId, effect.to, effect.count);
      return;
    case 'ifStage':
      runEffects(
        state,
        events,
        stageIndex(battle.stage) >= stageIndex(effect.min) ? effect.then : (effect.else ?? []),
        ctx,
      );
      return;
    case 'ifEvolvedThisTurn':
      runEffects(state, events, battle.evolvedThisTurn ? effect.then : (effect.else ?? []), ctx);
      return;
    case 'ifPlayedThisTurn':
      runEffects(
        state,
        events,
        battle.cardsPlayedThisTurn >= effect.min ? effect.then : (effect.else ?? []),
        ctx,
      );
      return;
    case 'ifNthCardThisTurn':
      // 3.5의 5번에서 실행되므로 방금 낸 카드까지 센 값 (02 4.3)
      if (battle.cardsPlayedThisTurn === effect.n) runEffects(state, events, effect.then, ctx);
      return;
    case 'gainHeat':
      setGauge(state, events, gaugeOf(state) + effect.amount);
      return;
    case 'clearHeat':
      setGauge(state, events, 0);
      return;
    case 'foxfire':
      shootFoxfire(state, events, foxfireShots(state, effect));
      return;
    case 'gainFoxfire':
      setGauge(state, events, gaugeOf(state) + effect.amount);
      return;
    case 'ifTargetWeakened': {
      const enemy = ctx.targetIndex === undefined ? undefined : battle.enemies[ctx.targetIndex];
      const met = enemy !== undefined && isWeakened(enemy);
      runEffects(state, events, met ? effect.then : (effect.else ?? []), ctx);
      return;
    }
    case 'ifDebt':
      runEffects(state, events, battle.memory < 0 ? effect.then : (effect.else ?? []), ctx);
      return;
    default:
      unreachable(effect, '카드 효과');
  }
}

/** 여우불: 무작위 적에게 지금 형태의 여우불 피해 (02 18.3). 연계 패시브가 없으면 아무 일도 없음 */
export function shootFoxfire(state: GameState, events: GameEvent[], shots: number): void {
  const combo = currentPassive(state)?.combo;
  if (!combo) return;
  for (let i = 0; i < shots; i++) {
    if (mustStop(state)) return;
    const living = livingEnemyIndexes(requireBattle(state));
    const target = living[nextInt(state, 'battle', living.length)];
    if (target !== undefined) hitEnemy(state, events, combo.damage, target, true);
  }
}

function runDamage(
  state: GameState,
  events: GameEvent[],
  effect: Extract<Effect, { op: 'damage' }>,
  ctx: EffectContext,
): void {
  const battle = requireBattle(state);
  // 비례는 효과를 시작할 때 한 번 셈 (02 18.8)
  const hits = scaledHits(state, effect);
  const base = scaledAmount(state, effect);
  const hit = (i: number) => {
    const enemy = battle.enemies[i];
    const extra = enemy && isWeakened(enemy) ? (effect.vsWeakened ?? 0) : 0;
    hitEnemy(state, events, base + extra, i);
  };
  for (let h = 0; h < hits; h++) {
    if (mustStop(state)) return;
    if (effect.target === 'enemy') {
      const i = ctx.targetIndex;
      if (i === undefined || !battle.enemies[i]?.alive) return; // 대상이 죽으면 남은 hit 건너뜀
      hit(i);
    } else if (effect.target === 'randomEnemy') {
      const living = livingEnemyIndexes(battle);
      const i = living[nextInt(state, 'battle', living.length)];
      if (i !== undefined) hit(i);
    } else {
      // allEnemies: 살아 있는 적을 앞에서부터 차례로
      for (const i of livingEnemyIndexes(battle)) {
        hit(i);
      }
    }
  }
}

/** 상태 효과 부여. 같은 상태를 또 받으면 값을 더합니다 (02 3.9) */
export function applyStatus(
  state: GameState,
  events: GameEvent[],
  target: Who,
  status: StatusId,
  amount: number,
): void {
  const battle = requireBattle(state);
  const statuses = target === 'player' ? battle.statuses : battle.enemies[target]?.statuses;
  if (!statuses) throw new Error(`없는 대상: ${target}`);
  statuses[status] += amount;
  events.push({ type: 'statusApplied', target, status, amount });
}
