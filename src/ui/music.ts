// 배경음악 (02 13.7): 악보를 글자로 적어 두고 Web Audio로 합성합니다. 소리 파일은 쓰지 않습니다.
// 세 곡 모두 이 게임을 위해 새로 만든 곡입니다 (2026-12-31 시안 아홉 곡에서 사용자가 고름).
import type { GameState } from '../core/index';
import { audio, type SoundLevel } from './sound';

export type MusicScene = 'map' | 'battle' | 'boss';

type Wave = 'triangle' | 'sawtooth' | 'pulse25' | 'pulse12';

/**
 * 악보. 마디는 `|`로 나누고 음은 "음이름/길이"(길이는 8분음표 단위, 한 마디는 8), `-`는 쉼.
 * steps와 북은 16분음표 한 칸에 글자 하나: `.`은 쉼, 숫자는 화음의 몇째 음, R은 으뜸음, 5는 5도 위.
 */
export interface Song {
  name: string;
  bpm: number;
  /** 휴대폰 스피커로 들리는 크기(250Hz 위)를 재서 곡끼리 맞춘 값 */
  level: number;
  /** 마디마다 화음 하나 */
  chords: string;
  lead: { wave: Wave; gain: number; echo: number; notes: string };
  arp: { wave: Wave; gain: number; steps: string };
  bass: { wave: Wave; gain: number; steps: string };
  /** 길게 깔리는 화음의 크기 (0이면 없음) */
  pad: number;
  /** k 큰북, h 심벌, s 작은북 */
  drums: { gain: number; k: string; h: string; s: string };
}

export const SONGS: Record<MusicScene, Song> = {
  map: {
    name: '밤거리 산책',
    bpm: 92,
    level: 0.52,
    chords: 'Am F C G Am F Dm E F G Em Am F G E E',
    lead: {
      wave: 'triangle',
      gain: 0.2,
      echo: 0.35,
      notes:
        'E5/3 D5/1 C5/2 A4/2|C5/3 A4/1 F4/2 A4/2|G4/2 C5/2 E5/3 D5/1|D5/4 B4/2 -/2|' +
        'E5/3 D5/1 C5/2 E5/2|A5/3 G5/1 F5/2 C5/2|D5/2 F5/2 E5/2 D5/2|E5/4 G#4/2 B4/2|' +
        'A5/4 G5/2 F5/2|G5/4 D5/2 B4/2|G5/3 E5/1 B4/4|C5/2 B4/2 A4/4|' +
        'A4/2 C5/2 F5/2 A5/2|G5/3 F5/1 D5/4|E5/2 D5/2 B4/2 G#4/2|B4/6 -/2',
    },
    arp: { wave: 'pulse25', gain: 0.035, steps: '0.1.2.1.0.1.2.1.' },
    bass: { wave: 'triangle', gain: 0.24, steps: 'R.....R.5.....5.' },
    pad: 0.03,
    drums: { gain: 0.45, k: 'x.......x.......', h: '..x...x...x...x.', s: '........x.......' },
  },
  battle: {
    name: '첫 번째 카드',
    bpm: 148,
    level: 0.93,
    chords: 'Am F G Am Am F G E F G Am C F G E E',
    lead: {
      wave: 'pulse25',
      gain: 0.085,
      echo: 0.2,
      notes:
        'A4/1 C5/1 E5/2 D5/1 C5/1 D5/2|C5/3 A4/1 F5/4|G5/1 F5/1 D5/2 B4/1 D5/1 G5/2|E5/6 -/2|' +
        'A4/1 C5/1 E5/2 A5/1 G5/1 E5/2|F5/3 E5/1 C5/4|D5/2 G5/2 B5/2 G5/2|G#5/4 E5/2 B4/2|' +
        'A5/3 G5/1 F5/2 A5/2|B5/3 A5/1 G5/2 D5/2|C6/3 B5/1 A5/2 E5/2|G5/4 E5/2 C5/2|' +
        'F5/2 A5/2 C6/2 A5/2|B5/2 G5/2 D5/2 G5/2|G#5/3 B5/1 E6/4|D6/1 B5/1 G#5/1 E5/1 -/4',
    },
    arp: { wave: 'pulse12', gain: 0.03, steps: '0.12..0.12..0.12' },
    bass: { wave: 'triangle', gain: 0.26, steps: 'R.R.R.R.R.R.5.R.' },
    pad: 0,
    drums: { gain: 0.8, k: 'x.......x.x.....', h: 'x.x.x.x.x.x.x.x.', s: '....x.......x...' },
  },
  boss: {
    name: '데바의 그림자',
    bpm: 100,
    level: 0.89,
    chords: 'Dm Eb Dm Eb Gm Dm Eb A Gm Dm Eb A Gm Eb A A',
    lead: {
      wave: 'sawtooth',
      gain: 0.09,
      echo: 0.3,
      notes:
        'D4/3 F4/1 A4/4|Bb4/3 A4/1 G4/4|F4/2 Eb4/2 D4/4|G4/2 Bb4/2 Eb5/4|' +
        'D5/3 Bb4/1 G4/4|A4/3 F4/1 D4/4|G4/2 Bb4/2 Eb5/2 D5/2|C#5/4 A4/4|' +
        'G4/2 Bb4/2 D5/4|F5/3 E5/1 D5/4|Eb5/4 Bb4/4|E5/4 C#5/4|' +
        'D5/2 G5/2 Bb5/4|G5/3 F5/1 Eb5/4|C#5/2 E5/2 G5/4|A4/6 -/2',
    },
    arp: { wave: 'pulse25', gain: 0.025, steps: '..0...0...0.0.0.' },
    bass: { wave: 'sawtooth', gain: 0.14, steps: 'R..RR...R..RR.R.' },
    pad: 0.045,
    drums: { gain: 0.95, k: 'x..xx...x..xx...', h: '................', s: '........x.....xx' },
  },
};

/** 한 마디의 음 칸 수 (16분음표) */
export const STEPS = 16;

export interface Note {
  part: 'lead' | 'arp' | 'bass' | 'pad' | 'k' | 'h' | 's';
  /** 마디 안의 시작과 길이 (16분음표 단위) */
  at: number;
  dur: number;
  /** MIDI 번호 (북은 0) */
  midi: number;
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function pitchClass(name: string): number {
  const accidental = name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0;
  return (SEMITONES[name[0]!]! + accidental + 12) % 12;
}

/** base와 같거나 바로 위에 있는 그 음 */
const above = (pitch: number, base: number) => base + ((((pitch - base) % 12) + 12) % 12);

/** 글자 악보를 마디마다의 음 목록으로. 마디 수나 길이가 맞지 않으면 오류 */
export function compileSong(song: Song): Note[][] {
  const chords = song.chords.split(' ');
  const leads = song.lead.notes.split('|');
  if (chords.length !== leads.length)
    throw new Error(`${song.name}: 화음과 멜로디의 마디 수가 다름`);
  return chords.map((name, bar) => {
    const root = pitchClass(name);
    const chord = [0, name.endsWith('m') ? 3 : 4, 7].map((step) => root + step);
    const notes: Note[] = [];
    let at = 0;
    for (const token of leads[bar]!.split(' ')) {
      const [pitch, length] = token.split('/') as [string, string];
      const dur = Number(length) * 2;
      if (pitch !== '-') {
        const midi = pitchClass(pitch) + 12 * (Number(pitch.at(-1)) + 1);
        notes.push({ part: 'lead', at, dur, midi });
      }
      at += dur;
    }
    if (at !== STEPS) throw new Error(`${song.name} ${bar + 1}마디: 길이가 ${at}`);
    const arp = chord.map((p) => above(p, 55)).sort((a, b) => a - b);
    // 휴대폰 스피커에서도 들리게 베이스를 너무 낮추지 않음
    const bass = above(root, 42);
    for (let i = 0; i < STEPS; i++) {
      const a = song.arp.steps[i]!;
      if (a !== '.') notes.push({ part: 'arp', at: i, dur: 1.6, midi: arp[Number(a)]! });
      const b = song.bass.steps[i]!;
      if (b !== '.')
        notes.push({ part: 'bass', at: i, dur: 1.7, midi: bass + (b === '5' ? 7 : 0) });
      for (const part of ['k', 'h', 's'] as const) {
        if (song.drums[part][i] === 'x') notes.push({ part, at: i, dur: 1, midi: 0 });
      }
    }
    if (song.pad > 0) {
      for (const p of chord) notes.push({ part: 'pad', at: 0, dur: STEPS, midi: above(p, 55) });
    }
    return notes;
  });
}

/** 화면마다의 곡: 판 안에서만. 제목과 결과 화면은 끝 음악이 들리게 조용히 */
export function musicSceneFor(state: GameState): MusicScene | null {
  if (state.phase === 'title' || state.phase === 'runWon' || state.phase === 'runLost') return null;
  if (state.phase !== 'battle' || !state.battle) return 'map';
  return state.battle.kind === 'boss' ? 'boss' : 'battle';
}

// ── 소리 만들기

/** 효과음(크게)보다 뒤에 깔리는 크기 */
const LEVEL_GAIN: Record<SoundLevel, number> = { off: 0, low: 0.28, high: 0.63 };

const pulses = new Map<Wave, PeriodicWave>();
let noise: AudioBuffer | null = null;

/** 옛 게임기의 가느다란 사각파 (한 주기에서 켜져 있는 비율이 duty) */
function setWave(ctx: AudioContext, osc: OscillatorNode, wave: Wave): void {
  if (wave === 'triangle' || wave === 'sawtooth') {
    osc.type = wave;
    return;
  }
  let made = pulses.get(wave);
  if (!made) {
    const duty = wave === 'pulse25' ? 0.25 : 0.125;
    const real = Float32Array.from({ length: 24 }, (_, k) =>
      k === 0 ? 0 : (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty),
    );
    made = ctx.createPeriodicWave(real, new Float32Array(24));
    pulses.set(wave, made);
  }
  osc.setPeriodicWave(made);
}

function playTone(
  ctx: AudioContext,
  outs: AudioNode[],
  t: { wave: Wave; midi: number; at: number; dur: number; gain: number; attack?: number },
): void {
  const attack = t.attack ?? 0.006;
  const end = t.at + t.dur;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t.at);
  amp.gain.linearRampToValueAtTime(t.gain, t.at + attack);
  amp.gain.setValueAtTime(t.gain, Math.max(t.at + attack, end - 0.03));
  amp.gain.linearRampToValueAtTime(0, end + 0.02);
  for (const out of outs) amp.connect(out);
  const freq = 440 * 2 ** ((t.midi - 69) / 12);
  const osc = ctx.createOscillator();
  setWave(ctx, osc, t.wave);
  osc.frequency.value = freq;
  osc.connect(amp);
  osc.start(t.at);
  osc.stop(end + 0.02);
  // 긴 멜로디 음은 끝을 살짝 떨게
  if (outs.length > 1 && t.dur > 0.35) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, t.at + 0.2);
    depth.gain.linearRampToValueAtTime(freq * 0.006, t.at + 0.4);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t.at);
    lfo.stop(end + 0.02);
  }
}

const DRUMS = { k: [0.5, 0.16], s: [0.22, 0.13], h: [0.07, 0.04] } as const;

function playDrum(
  ctx: AudioContext,
  out: AudioNode,
  part: 'k' | 'h' | 's',
  at: number,
  volume: number,
) {
  const [gain, dur] = DRUMS[part];
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain * volume, at);
  amp.gain.exponentialRampToValueAtTime(0.0005, at + dur);
  amp.connect(out);
  if (part === 'k') {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.09);
    osc.connect(amp);
    osc.start(at);
    osc.stop(at + dur);
    return;
  }
  if (!noise) {
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 4), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = part === 'h' ? 'highpass' : 'bandpass';
  filter.frequency.value = part === 'h' ? 7000 : 1900;
  filter.Q.value = 0.6;
  src.connect(filter).connect(amp);
  src.start(at);
  src.stop(at + dur);
}

// ── 이어서 연주하기

interface Playing {
  scene: MusicScene;
  song: Song;
  bars: Note[][];
  /** 크기 조절. 곡을 바꿀 때 여기를 줄이고 끊음 */
  out: GainNode;
  bus: GainNode;
  echo: DelayNode;
  bar: number;
  /** 다음 마디의 시작 (AudioContext 시각, 초) */
  next: number;
}

/** 이만큼 앞까지 미리 예약 (초). 화면이 잠깐 버벅여도 끊기지 않게 */
const AHEAD = 1.2;
const FADE = 0.5;

let level: SoundLevel = 'off';
let scene: MusicScene | null = null;
let playing: Playing | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
/** 한 번이라도 화면을 눌렀는지. 그전에는 브라우저가 소리를 막음 */
let unlocked = false;
/** 지도 곡은 전투를 마치고 오면 멈췄던 마디부터 (늘 첫머리만 들리지 않게) */
let mapBar = 0;

function playBar(ctx: AudioContext, p: Playing): void {
  const { song, bus, echo } = p;
  const step = 60 / song.bpm / 4;
  for (const n of p.bars[p.bar]!) {
    const at = p.next + n.at * step;
    const dur = n.dur * step;
    if (n.part === 'k' || n.part === 'h' || n.part === 's') {
      playDrum(ctx, bus, n.part, at, song.drums.gain);
    } else if (n.part === 'lead') {
      const { wave, gain } = song.lead;
      playTone(ctx, [bus, echo], { wave, midi: n.midi, at, dur: dur * 0.94, gain });
    } else if (n.part === 'pad') {
      playTone(ctx, [bus], {
        wave: 'triangle',
        midi: n.midi,
        at,
        dur,
        gain: song.pad,
        attack: 0.12,
      });
    } else {
      const { wave, gain } = song[n.part];
      playTone(ctx, [bus], { wave, midi: n.midi, at, dur, gain });
    }
  }
}

/** 앞으로 AHEAD초 안에 시작할 마디를 예약 */
function feed(): void {
  const ctx = audio();
  const p = playing;
  if (!ctx || !p || ctx.state !== 'running') return;
  // 너무 오래 멈췄다 왔으면 지나간 마디를 몰아서 내지 않고 지금부터 이어 감
  if (p.next < ctx.currentTime) p.next = ctx.currentTime + 0.05;
  while (p.next < ctx.currentTime + AHEAD) {
    playBar(ctx, p);
    p.next += 240 / p.song.bpm;
    p.bar = (p.bar + 1) % p.bars.length;
  }
}

function start(ctx: AudioContext, wanted: MusicScene): void {
  const song = SONGS[wanted];
  const out = ctx.createGain();
  out.gain.value = LEVEL_GAIN[level];
  out.connect(ctx.destination);
  const bus = ctx.createGain();
  bus.gain.value = song.level;
  bus.connect(out);
  // 메아리는 멜로디에만
  const echo = ctx.createDelay(1);
  echo.delayTime.value = (60 / song.bpm) * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.35;
  const wet = ctx.createGain();
  wet.gain.value = song.lead.echo;
  echo.connect(feedback).connect(echo);
  echo.connect(wet).connect(bus);
  playing = {
    scene: wanted,
    song,
    bars: compileSong(song),
    out,
    bus,
    echo,
    bar: wanted === 'map' ? mapBar : 0,
    next: ctx.currentTime + 0.25,
  };
  timer = setInterval(feed, 200);
  feed();
}

function stop(ctx: AudioContext): void {
  if (!playing) return;
  const { out, scene: ended, bar, bars } = playing;
  // 이미 예약한 마디는 다 못 들려준 것이므로 하나 앞에서
  if (ended === 'map') mapBar = (bar + bars.length - 1) % bars.length;
  out.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
  setTimeout(() => out.disconnect(), FADE * 1000);
  if (timer !== null) clearInterval(timer);
  timer = null;
  playing = null;
}

/** 지금 화면·설정에 맞게 곡을 켜고 끔 */
function sync(): void {
  const wanted = unlocked && level !== 'off' ? scene : null;
  if (wanted === (playing?.scene ?? null)) return;
  const ctx = audio();
  if (!ctx) return;
  stop(ctx);
  if (wanted) start(ctx, wanted);
}

/** 화면이 바뀔 때마다 부름. 같은 곡이면 끊지 않고 이어 감 */
export function setMusicScene(next: MusicScene | null): void {
  scene = next;
  sync();
}

export function setMusicLevel(next: SoundLevel): void {
  level = next;
  const ctx = playing && audio();
  if (playing && ctx) playing.out.gain.setTargetAtTime(LEVEL_GAIN[next], ctx.currentTime, 0.03);
  sync();
}

/** 화면을 처음 눌렀을 때 소리를 켬. 앱을 다시 연 판에서도 첫 터치부터 음악이 나옴 */
export function installMusic(target: Window): () => void {
  const onGesture = () => {
    unlocked = true;
    sync();
    if (playing) audio(); // 브라우저가 멈춰 둔 소리를 다시 켬
  };
  const events = ['pointerup', 'keydown'] as const;
  for (const e of events) target.addEventListener(e, onGesture, true);
  return () => {
    for (const e of events) target.removeEventListener(e, onGesture, true);
  };
}
