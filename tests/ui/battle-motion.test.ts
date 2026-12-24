// 도트 동작의 박자 (src/ui/playback.ts windupFor·playbackRate, src/ui/battleIntro.ts introMs):
// 카드를 내거나 적이 행동한 뒤 첫 피해까지 남은 시간을 재생 줄에서 읽고, 전투 시작 연출 길이를 정함
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../src/core/index';
import { INTRO_MS, introMs } from '../../src/ui/battleIntro';
import { eventDuration, playbackRate, windupFor } from '../../src/ui/playback';

const damage = (source: 'player' | number, target: 'player' | number): GameEvent => ({
  type: 'damage',
  source,
  target,
  amount: 6,
  blocked: 0,
  tempHpLost: 0,
  hpLost: 6,
  attrMult: 1,
});
const played: GameEvent = { type: 'cardPlayed', cardUid: 1, targetIndex: 0 };
const moved: GameEvent = { type: 'enemyMoved', enemyIndex: 1, moveId: 'bite' };

describe('windupFor', () => {
  it('공격 카드: 파트너가 곧 때림, 남은 시간은 카드 내기 시간', () => {
    expect(windupFor(played, [damage('player', 0)], 'normal')).toEqual({
      who: 'player',
      leadMs: eventDuration(played, 'normal'),
    });
  });

  it('사이에 시간이 걸리는 일이 있으면 그만큼 더함 (시간이 안 걸리는 일은 0)', () => {
    const status: GameEvent = { type: 'statusApplied', target: 0, status: 'weak', amount: 1 };
    const rest: GameEvent[] = [{ type: 'memoryChanged', memory: 2 }, status, damage('player', 0)];
    expect(windupFor(played, rest, 'normal')?.leadMs).toBe(
      eventDuration(played, 'normal') + eventDuration(status, 'normal'),
    );
  });

  it('적 행동: 그 적이 파트너를 때리면 그 적, 빠르게면 시간도 짧게', () => {
    expect(windupFor(moved, [damage(1, 'player')], 'normal')).toEqual({
      who: 1,
      leadMs: eventDuration(moved, 'normal'),
    });
    expect(windupFor(moved, [damage(1, 'player')], 'fast')?.leadMs).toBe(
      eventDuration(moved, 'fast'),
    );
  });

  it('피해가 없거나 다음 카드·다른 적 행동·턴 시작 뒤의 피해면 없음', () => {
    expect(
      windupFor(played, [{ type: 'shieldGained', target: 'player', amount: 5 }], 'normal'),
    ).toBeNull();
    expect(
      windupFor(played, [{ type: 'cardPlayed', cardUid: 2 }, damage('player', 0)], 'normal'),
    ).toBeNull();
    expect(
      windupFor(
        moved,
        [{ type: 'enemyMoved', enemyIndex: 0, moveId: 'x' }, damage(0, 'player')],
        'normal',
      ),
    ).toBeNull();
    expect(
      windupFor(moved, [{ type: 'turnStarted', turn: 2 }, damage(1, 'player')], 'normal'),
    ).toBeNull();
    // 다른 쪽이 준 피해는 상관없음
    expect(windupFor(moved, [damage(0, 'player')], 'normal')).toBeNull();
  });

  it('카드 내기·적 행동이 아닌 일에는 없음', () => {
    expect(windupFor(damage('player', 0), [damage('player', 0)], 'normal')).toBeNull();
  });
});

describe('playbackRate', () => {
  it('보통 1, 빠르게 2.5배, 연출 끔은 1 (재생이 없음)', () => {
    expect(playbackRate('normal')).toBe(1);
    expect(playbackRate('fast')).toBeCloseTo(2.5);
    expect(playbackRate('off')).toBe(1);
  });
});

describe('introMs (전투 시작에 달려 들어오기)', () => {
  it('보통은 0.6초 안, 빠르게면 짧게', () => {
    expect(introMs('normal', false)).toBe(INTRO_MS);
    expect(INTRO_MS).toBeLessThanOrEqual(600);
    expect(introMs('fast', false)).toBe(240);
  });

  it('움직임 줄이기나 연출 끔이면 하지 않음', () => {
    expect(introMs('normal', true)).toBe(0);
    expect(introMs('fast', true)).toBe(0);
    expect(introMs('off', false)).toBe(0);
  });
});
