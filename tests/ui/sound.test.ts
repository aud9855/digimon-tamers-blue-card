// 02 13.7 효과음: 어떤 일에 어떤 소리를 내는지 (소리 자체는 브라우저에서만)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '../../src/core/index';
import { constants, getCards } from '../../src/data/index';
import { eventDuration } from '../../src/ui/playback';
import {
  endingSound,
  playFeedback,
  playFeedbackBatch,
  playSound,
  setSoundLevel,
  setVibrationEnabled,
  soundLength,
  SOUNDS,
  soundFor,
  soundsForBatch,
} from '../../src/ui/sound';

const dmg = (target: 'player' | number, hpLost: number): GameEvent => ({
  type: 'damage',
  source: target === 'player' ? 0 : 'player',
  target,
  amount: 5,
  blocked: 5 - hpLost,
  tempHpLost: 0,
  hpLost,
  attrMult: 1,
});

describe('효과음 (02 13.7)', () => {
  it('일마다 소리', () => {
    expect(soundFor({ type: 'cardPlayed', cardUid: 1 } as GameEvent)).toBe('card');
    expect(soundFor(dmg(0, 3))).toBe('hit');
    expect(soundFor(dmg(0, 0))).toBe('block');
    expect(soundFor(dmg('player', 3))).toBe('hurt');
    expect(soundFor({ type: 'enemyDied', enemyIndex: 0 })).toBe('enemyDown');
    expect(soundFor({ type: 'runEnded', won: false })).toBe('runLost');
    expect(
      soundFor({
        type: 'evolved',
        from: 'rookie',
        to: 'champion',
        cost: 3,
        tempHpGained: 8,
        formId: 'growlmon',
      }),
    ).toBe('evolve');
    expect(
      soundFor({
        type: 'evolved',
        from: 'ultimate',
        to: 'mega',
        cost: 0,
        tempHpGained: 25,
        formId: 'megidramon',
      }),
    ).toBe('rampage');
    expect(soundFor({ type: 'cardDrawn', cardUid: 1 })).toBeNull();
  });

  it('전투 밖의 일과 턴 시작·가속·약화에도 소리', () => {
    expect(soundFor({ type: 'nodeEntered', nodeId: 'a', nodeType: 'battle' })).toBe('step');
    const gained = (defId: string) => soundFor({ type: 'cardGained', cardUid: 1, defId });
    expect(gained(getCards().find((c) => c.type === 'attack')?.id ?? '')).toBe('cardGain');
    expect(gained(constants.RAMPAGE_CURSE_ID)).toBe('debuff');
    expect(soundFor({ type: 'hpLost', amount: 3 })).toBe('hurt');
    expect(soundFor({ type: 'bitsChanged', bits: 5 })).toBe('bits');
    expect(soundFor({ type: 'chipGained', chipId: 'x' })).toBe('chip');
    expect(soundFor({ type: 'cardUpgraded', cardUid: 1 })).toBe('upgrade');
    expect(soundFor({ type: 'turnStarted', turn: 1 })).toBe('turn');
    expect(soundFor({ type: 'accelChanged', enemyIndex: 0, accel: 2 })).toBe('accel');
    // 공격하고 가속이 0이 된 것은 조용히
    expect(soundFor({ type: 'accelChanged', enemyIndex: 0, accel: 0 })).toBeNull();
    const status = (id: 'weak' | 'vulnerable' | 'strength'): GameEvent => ({
      type: 'statusApplied',
      target: 0,
      status: id,
      amount: 1,
    });
    expect(soundFor(status('weak'))).toBe('debuff');
    expect(soundFor(status('vulnerable'))).toBe('debuff');
    expect(soundFor(status('strength'))).toBeNull();
  });

  it('전투 중에 더한 소리는 빠르게 재생에서도 다음 일이 오기 전에 끝남', () => {
    const events: GameEvent[] = [
      { type: 'turnStarted', turn: 1 },
      { type: 'accelChanged', enemyIndex: 0, accel: 2 },
      { type: 'statusApplied', target: 0, status: 'weak', amount: 1 },
    ];
    for (const e of events) {
      const kind = soundFor(e);
      if (!kind) throw new Error(e.type);
      expect(soundLength(kind) * 1000, e.type).toBeLessThanOrEqual(eventDuration(e, 'fast'));
    }
  });

  it('자주 나는 소리는 맞고 때리는 소리에 자리를 내줌', () => {
    expect(
      soundsForBatch([
        { type: 'statusApplied', target: 'player', status: 'weak', amount: 1 },
        { type: 'accelChanged', enemyIndex: 0, accel: 2 },
        { type: 'turnStarted', turn: 2 },
        dmg('player', 3),
        dmg(0, 3),
      ]),
    ).toEqual(['turn', 'hurt', 'hit']);
  });

  it('건너뛰면 끝을 알리는 소리 하나만', () => {
    const won: GameEvent[] = [dmg(0, 3), { type: 'runEnded', won: false }];
    expect(endingSound(won)).toBe('runLost');
    expect(endingSound([dmg(0, 3), { type: 'chipGained', chipId: 'x' }])).toBeNull();
    expect(endingSound([])).toBeNull();
  });

  it('한꺼번에 처리할 때는 종류마다 한 번 일어난 순서로, 판이 끝나면 끝 음악만', () => {
    const events: GameEvent[] = [
      dmg(0, 3),
      dmg(0, 3),
      { type: 'enemyDied', enemyIndex: 0 },
      { type: 'chipGained', chipId: 'x' },
    ];
    expect(soundsForBatch(events)).toEqual(['hit', 'enemyDown', 'chip']);
    expect(soundsForBatch([...events, { type: 'runEnded', won: true }])).toEqual(['runWon']);
  });

  it('모든 소리에 음이 있고, Web Audio가 없으면 아무 일도 없음', () => {
    for (const tones of Object.values(SOUNDS)) expect(tones.length).toBeGreaterThan(0);
    expect(() => playSound('win')).not.toThrow();
  });
});

describe('소리 크기와 진동 (02 13.7)', () => {
  /** 울린 음마다 시작·끝(초)과 가장 큰 크기 */
  let tones: { start: number; stop: number; peak: number }[];
  const vibrate = vi.fn(() => true);

  beforeEach(() => {
    tones = [];
    vibrate.mockClear();
    class FakeContext {
      currentTime = 0;
      state = 'running';
      destination = {};
      last = { start: 0, stop: 0, peak: 0 };
      createOscillator() {
        const tone = { start: 0, stop: 0, peak: 0 };
        this.last = tone;
        tones.push(tone);
        return {
          type: 'sine',
          frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect: (node: unknown) => node,
          start: (at: number) => (tone.start = at),
          stop: (at: number) => (tone.stop = at),
        };
      }
      createGain() {
        const tone = this.last;
        const keep = (v: number) => (tone.peak = Math.max(tone.peak, v));
        return {
          gain: { setValueAtTime: keep, exponentialRampToValueAtTime: keep },
          connect: (node: unknown) => node,
        };
      }
    }
    vi.stubGlobal('window', { AudioContext: FakeContext });
    vi.stubGlobal('navigator', { vibrate });
  });
  afterEach(() => {
    setSoundLevel('high');
    setVibrationEnabled(true);
    vi.unstubAllGlobals();
  });

  // sound.ts는 AudioContext를 한 번만 만들므로 확인마다 새로 불러옴
  async function fresh() {
    vi.resetModules();
    return import('../../src/ui/sound');
  }

  it('작게는 크게보다 작고, 끄면 소리가 없음', async () => {
    const sound = await fresh();
    sound.playSound('hit');
    const loud = Math.max(...tones.map((t) => t.peak));
    tones = [];
    sound.setSoundLevel('low');
    sound.playSound('hit');
    const low = Math.max(...tones.map((t) => t.peak));
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(loud);
    tones = [];
    sound.setSoundLevel('off');
    sound.playSound('hit');
    expect(tones).toEqual([]);
  });

  it('여러 소리는 앞 소리가 끝난 뒤에 차례로, 진동은 하나만', async () => {
    const sound = await fresh();
    const kinds = ['win', 'hit', 'enemyDown'] as const;
    sound.playFeedbackBatch(kinds);
    let from = 0;
    let at = 0;
    for (const kind of kinds) {
      const mine = tones.slice(from, from + SOUNDS[kind].length);
      expect(Math.min(...mine.map((t) => t.start))).toBeCloseTo(at);
      from += mine.length;
      at += soundLength(kind);
    }
    expect(from).toBe(tones.length);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('진동은 타격과 진화에만, 끄면 없음. 소리를 꺼도 진동은 따로', () => {
    setSoundLevel('off');
    playFeedback('hurt');
    playFeedback('evolve');
    expect(vibrate).toHaveBeenCalledTimes(2);
    playFeedback('card');
    playFeedback('bits');
    expect(vibrate).toHaveBeenCalledTimes(2);
    setVibrationEnabled(false);
    playFeedback('hurt');
    playFeedbackBatch(['hurt', 'hit']);
    expect(vibrate).toHaveBeenCalledTimes(2);
    expect(tones).toEqual([]);
  });

  it('진동 기능이 없는 브라우저에서는 아무 일도 없음', () => {
    vi.stubGlobal('navigator', {});
    setSoundLevel('off');
    expect(() => playFeedback('hurt')).not.toThrow();
  });
});
