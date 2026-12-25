// 카드를 내거나 턴을 끝내기 전에 보여 줄 피해 (화면용, 03 5.4).
// 공식을 다시 쓰지 않고 복사본에 실제 규칙(카드 내기, 턴 끝)을 돌려 일어난 일을 읽습니다.
import { playCard, cardNeedsTarget } from './battle/cards';
import { endTurn } from './battle/turn';
import { cloneState } from './clone';
import { cardFace, livingEnemyIndexes, requireRun } from './helpers';
import type { Effect, GameEvent, GameState } from './types';

type DamageEvent = Extract<GameEvent, { type: 'damage' }>;

/** 카드를 냈을 때 적 하나가 받을 피해 */
export interface AttackPreview {
  enemyIndex: number;
  /** 피해 합 (실드로 막기 전). 무작위 대상이면 hit 하나의 피해 */
  damage: number;
  /** 실드를 뺀, 실제로 깎일 HP. 무작위 대상이면 hit 하나 기준 */
  hpLost: number;
  /** 속성 배율 (02 3.8). 1보다 크면 유리, 작으면 불리 */
  attrMult: number;
  /** 이 카드로 쓰러지는지. 무작위 대상이면 누가 맞을지 모르므로 항상 false */
  kills: boolean;
  /** 무작위 대상일 때만: 때리는 횟수 (모든 적에게 나뉨) */
  randomHits?: number;
}

/** 무작위 적을 때리는 효과가 있는지 (조건 효과 안쪽 포함) */
function hitsRandomEnemy(effects: readonly Effect[]): boolean {
  return effects.some((e) => {
    if (e.op === 'damage') return e.target === 'randomEnemy';
    if (
      e.op === 'ifStage' ||
      e.op === 'ifEvolvedThisTurn' ||
      e.op === 'ifPlayedThisTurn' ||
      e.op === 'ifTargetWeakened' ||
      e.op === 'ifDebt'
    ) {
      return hitsRandomEnemy(e.then) || hitsRandomEnemy(e.else ?? []);
    }
    if (e.op === 'ifNthCardThisTurn') return hitsRandomEnemy(e.then);
    return false;
  });
}

/** 복사본에서 카드를 내고, 그 적이 받은 피해만 모음 */
function damageTo(
  sim: GameState,
  cardUid: number,
  enemyIndex: number,
  targetIndex: number | undefined,
): { hits: DamageEvent[]; kills: boolean } {
  const events: GameEvent[] = [];
  playCard(sim, events, cardUid, targetIndex);
  // 여우불은 누가 맞을지 모르므로 넣지 않음 (02 18.3)
  const hits: DamageEvent[] = [];
  let kills = false;
  let byFoxfire = false;
  for (const e of events) {
    if (e.type === 'damage' && e.source === 'player') {
      byFoxfire = e.foxfire === true;
      if (!byFoxfire && e.target === enemyIndex) hits.push(e);
    } else if (e.type === 'enemyDied' && e.enemyIndex === enemyIndex) {
      kills = !byFoxfire;
    }
  }
  return { hits, kills };
}

/**
 * 손패의 카드를 지금 내면 적마다 받을 피해. 피해를 주지 않는 카드면 빈 목록.
 * - 적을 고르는 카드: 그 적을 골랐을 때 그 적이 받는 피해를 적마다 따로 계산
 * - 무작위 대상이고 적이 둘 이상: 누가 맞을지는 알려 주지 않고 한 번의 피해와 횟수만
 */
export function previewAttack(state: GameState, cardUid: number): AttackPreview[] {
  const battle = state.battle;
  const card = battle?.hand.find((c) => c.uid === cardUid);
  if (!battle || !card) return [];
  const needsTarget = cardNeedsTarget(card);
  const living = livingEnemyIndexes(battle);
  const random = living.length > 1 && hitsRandomEnemy(cardFace(card).effects);

  return living.flatMap((enemyIndex): AttackPreview[] => {
    const sim = cloneState(state);
    if (random) {
      // 이 적만 남기고 쓰러지지 않게 해서, 모든 hit을 이 적이 맞은 것으로 셈 (난수 결과가 새지 않음)
      sim.battle?.enemies.forEach((e, i) => {
        if (i === enemyIndex) e.hp = Number.MAX_SAFE_INTEGER;
        else e.alive = false;
      });
    }
    const { hits, kills } = damageTo(
      sim,
      cardUid,
      enemyIndex,
      needsTarget ? enemyIndex : undefined,
    );
    const first = hits[0];
    if (!first) return [];
    if (random) {
      return [
        {
          enemyIndex,
          damage: first.amount,
          hpLost: first.hpLost,
          attrMult: first.attrMult,
          kills: false,
          randomHits: hits.length,
        },
      ];
    }
    return [
      {
        enemyIndex,
        damage: hits.reduce((sum, h) => sum + h.amount, 0),
        hpLost: hits.reduce((sum, h) => sum + h.hpLost, 0),
        attrMult: first.attrMult,
        kills,
      },
    ];
  });
}

/** 지금 턴을 끝내면 받을 피해 */
export interface IncomingPreview {
  /** 모든 적의 피해 합 (막기 전) */
  damage: number;
  /** 잃을 HP: 공격에서 실드와 임시 HP를 뺀 값 + 폭주의 대가 (02 13.2) */
  hpLost: number;
  /** 다음 내 턴이 오기 전에 쓰러지는지 */
  lethal: boolean;
}

/**
 * 지금 턴을 끝내면 받을 피해 (02 3.10). 공격하는 적도 폭주의 대가도 없으면 null.
 * 당겨쓴 가속, 턴 끝에 줄어드는 내 취약, 앞의 적이 먼저 거는 취약까지 들어 있습니다.
 */
export function previewIncoming(state: GameState): IncomingPreview | null {
  if (!state.battle) return null;
  const hp = requireRun(state).hp;
  const sim = cloneState(state);
  // 중간에 쓰러져 남은 공격이 빠지지 않게 (이 값은 이번 적 턴의 피해에 영향 없음)
  requireRun(sim).hp = Number.MAX_SAFE_INTEGER;
  const events: GameEvent[] = [];
  endTurn(sim, events);
  const hits = events.filter((e): e is DamageEvent => e.type === 'damage' && e.target === 'player');
  // 폭주의 대가는 다음 턴이 시작되자마자, 메모리를 채우기(memoryChanged) 전에 나감 (02 3.3).
  // 그 뒤의 일은 칩과 뽑기라 넣지 않음
  const refill = events.findIndex((e) => e.type === 'memoryChanged');
  const rampageLoss = events
    .slice(0, refill < 0 ? events.length : refill)
    .reduce((sum, e) => sum + (e.type === 'hpLost' ? e.amount : 0), 0);
  if (hits.length === 0 && rampageLoss === 0) return null;
  const hpLost = hits.reduce((sum, h) => sum + h.hpLost, 0) + rampageLoss;
  return {
    damage: hits.reduce((sum, h) => sum + h.amount, 0),
    hpLost,
    lethal: hpLost >= hp,
  };
}
