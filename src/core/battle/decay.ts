// 턴이 지나 줄어드는 것: 실드(02 3.3의 2번, 3.10의 4번), 약화·취약(3.10의 3·4번)
import { requireBattle } from '../helpers';
import type { GameEvent, GameState, Who } from '../types';

/** 줄어든 것이 있을 때만, 화면이 재생 중에 따라가도록 줄어든 뒤의 값을 알림 */
function decay(
  state: GameState,
  events: GameEvent[],
  target: Who,
  change: (unit: { shield: number; statuses: { weak: number; vulnerable: number } }) => void,
): void {
  const battle = requireBattle(state);
  const unit = target === 'player' ? battle : battle.enemies[target];
  if (!unit) throw new Error(`없는 대상: ${target}`);
  const before = [unit.shield, unit.statuses.weak, unit.statuses.vulnerable];
  change(unit);
  const { shield } = unit;
  const { weak, vulnerable } = unit.statuses;
  if (shield === before[0] && weak === before[1] && vulnerable === before[2]) return;
  events.push({ type: 'decayed', target, shield, weak, vulnerable });
}

/** 실드를 이 값으로 */
export function decayShield(
  state: GameState,
  events: GameEvent[],
  target: Who,
  shield: number,
): void {
  decay(state, events, target, (unit) => {
    unit.shield = shield;
  });
}

/** 약화·취약 1씩 감소 */
export function decayStatuses(state: GameState, events: GameEvent[], target: Who): void {
  decay(state, events, target, ({ statuses }) => {
    statuses.weak = Math.max(0, statuses.weak - 1);
    statuses.vulnerable = Math.max(0, statuses.vulnerable - 1);
  });
}
