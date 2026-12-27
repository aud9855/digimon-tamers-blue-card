// 02 23절 오늘의 판: 날짜로 정해지는 시드와 테이머
import { describe, expect, it } from 'vitest';
import { applyAction, createInitialState, dailyRun, fullUnlocks } from '../../src/core/index';
import { getTamers } from '../../src/data/index';

describe('오늘의 판 (02 23절)', () => {
  it('같은 날이면 같고, 날마다 시드가 다르고, 테이머는 빠짐없이 돌아간다', () => {
    const count = getTamers().length;
    const days = Array.from({ length: count }, (_, i) => dailyRun(20_000 + i));
    expect(dailyRun(20_000)).toEqual(days[0]);
    expect(new Set(days.map((d) => d.seed)).size).toBe(count);
    expect(new Set(days.map((d) => d.tamerId)).size).toBe(count);
    expect(dailyRun(20_000 + count).tamerId).toBe(days[0]!.tamerId);
  });

  it('모두 열린 조건이면 어느 테이머의 날이든 시작할 수 있고, 지도와 시작 칩 후보가 같다', () => {
    for (let day = 20_000; day < 20_000 + getTamers().length; day++) {
      const { seed, tamerId } = dailyRun(day);
      const start = () =>
        applyAction(createInitialState(seed, fullUnlocks()), { type: 'startRun', tamerId }).state;
      expect(start().run?.tamerId).toBe(tamerId);
      expect(start()).toEqual(start());
    }
  });

  it('이상한 날 수는 예외', () => {
    for (const bad of [-1, 1.5, NaN]) expect(() => dailyRun(bad)).toThrow(RangeError);
  });
});
