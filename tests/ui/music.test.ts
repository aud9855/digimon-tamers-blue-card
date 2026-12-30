// 02 13.7 배경음악: 악보가 맞는지, 화면마다 맞는 곡인지, 켜고 끄기 (듣기 좋은지는 사람이 판단)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, type GameState, type Phase } from '../../src/core/index';
import { compileSong, musicSceneFor, SONGS, STEPS, type MusicScene } from '../../src/ui/music';
import { botBattleState } from '../../src/ui/debug';

const SCENES = Object.keys(SONGS) as MusicScene[];

describe('배경음악 악보 (02 13.7)', () => {
  it.each(SCENES)('%s: 마디가 꽉 차고 음이 마디 안에 있음', (scene) => {
    const bars = compileSong(SONGS[scene]);
    expect(bars).toHaveLength(16);
    for (const part of ['k', 'h', 's'] as const)
      expect(SONGS[scene].drums[part]).toHaveLength(STEPS);
    for (const notes of bars) {
      expect(notes.some((n) => n.part === 'lead')).toBe(true);
      expect(notes.some((n) => n.part === 'bass')).toBe(true);
      for (const n of notes) {
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(STEPS);
        // 숫자가 아닌 음(잘못 적은 이름)이 없고, 휴대폰 스피커로 낼 수 있는 높이
        if (!['k', 'h', 's'].includes(n.part)) {
          expect(n.midi).toBeGreaterThanOrEqual(42);
          expect(n.midi).toBeLessThanOrEqual(96);
        }
      }
    }
  });

  it('길이가 틀린 악보는 오류', () => {
    const song = SONGS.map;
    const notes = song.lead.notes.replace('E5/3', 'E5/2');
    expect(() => compileSong({ ...song, lead: { ...song.lead, notes } })).toThrow('1마디');
    expect(() => compileSong({ ...song, chords: 'Am F' })).toThrow('마디 수');
  });
});

describe('화면마다의 곡 (02 13.7)', () => {
  const at = (phase: Phase): GameState => ({ ...createInitialState(1), phase });

  it('제목과 결과는 조용히, 전투가 아니면 지도 곡', () => {
    for (const phase of ['title', 'runWon', 'runLost'] as const) {
      expect(musicSceneFor(at(phase))).toBeNull();
    }
    for (const phase of [
      'startChip',
      'map',
      'shop',
      'rest',
      'event',
      'reward',
      'actClear',
    ] as const) {
      expect(musicSceneFor(at(phase))).toBe('map');
    }
  });

  it('일반·강적은 전투 곡, 보스는 보스 곡', () => {
    const state = botBattleState(3, 7);
    const as = (kind: 'normal' | 'elite' | 'boss') =>
      musicSceneFor({ ...state, battle: { ...state.battle!, kind } });
    expect([as('normal'), as('elite'), as('boss')]).toEqual(['battle', 'battle', 'boss']);
  });
});

describe('켜고 끄기 (02 13.7)', () => {
  let started: number[];
  let contexts: { state: string; currentTime: number }[];
  let press: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    started = [];
    contexts = [];
    const param = () => ({
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      setTargetAtTime() {},
    });
    const node = () => ({
      gain: param(),
      frequency: param(),
      delayTime: param(),
      Q: param(),
      connect: (next: unknown) => next,
      disconnect() {},
      setPeriodicWave() {},
      start: (t: number) => started.push(t),
      stop() {},
    });
    class FakeContext {
      state = 'running';
      currentTime = 0;
      sampleRate = 100;
      destination = {};
      constructor() {
        contexts.push(this);
      }
      createGain = node;
      createOscillator = node;
      createDelay = node;
      createBiquadFilter = node;
      createBufferSource = node;
      createPeriodicWave = () => ({});
      createBuffer = () => ({ getChannelData: () => new Float32Array(25) });
      suspend = async () => void (this.state = 'suspended');
      resume = async () => void (this.state = 'running');
    }
    vi.stubGlobal('window', { AudioContext: FakeContext });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function fresh() {
    const music = await import('../../src/ui/music');
    const sound = await import('../../src/ui/sound');
    const target = {
      addEventListener: (_: string, f: () => void) => (press = f),
      removeEventListener() {},
    };
    music.installMusic(target as unknown as Window);
    return { ...music, ...sound };
  }
  /** 시간을 보내며 그동안 새로 예약된 음의 수 */
  function play(seconds: number): number {
    const before = started.length;
    for (let t = 0; t < seconds; t += 0.2) {
      if (contexts[0]?.state === 'running') contexts[0].currentTime += 0.2;
      vi.advanceTimersByTime(200);
    }
    return started.length - before;
  }

  it('누르기 전에는 소리 장치를 만들지 않고, 처음 누르면 나옴', async () => {
    const m = await fresh();
    m.setMusicLevel('high');
    m.setMusicScene('map');
    expect(contexts).toHaveLength(0);
    press();
    expect(contexts).toHaveLength(1);
    expect(play(10)).toBeGreaterThan(50);
  });

  it('끄거나 제목으로 가면 더 예약하지 않고, 다시 켜면 이어 나옴', async () => {
    const m = await fresh();
    m.setMusicLevel('high');
    m.setMusicScene('battle');
    press();
    m.setMusicLevel('off');
    expect(play(5)).toBe(0);
    m.setMusicLevel('low');
    expect(play(5)).toBeGreaterThan(0);
    m.setMusicScene(null);
    expect(play(5)).toBe(0);
  });

  it('앱이 뒤로 가면 효과음도 음악도 멈추고, 돌아오면 이어 나옴', async () => {
    const m = await fresh();
    m.setMusicLevel('high');
    m.setMusicScene('map');
    press();
    m.setAway(true);
    m.setMusicScene('boss'); // 뒤에 있는 동안 화면이 바뀌어도
    expect(play(5)).toBe(0);
    const before = started.length;
    m.playSound('hit');
    expect(started).toHaveLength(before);
    expect(contexts[0]!.state).toBe('suspended');
    m.setAway(false);
    expect(play(5)).toBeGreaterThan(0);
  });

  it('같은 곡이면 처음부터 다시 틀지 않음', async () => {
    const m = await fresh();
    m.setMusicLevel('high');
    m.setMusicScene('map');
    press();
    const before = started.length;
    m.setMusicScene('map');
    press();
    expect(started).toHaveLength(before);
  });
});
