// 필드 도트 (서바이버 방식, src/ui/art/fieldDot.ts): 시트 형식·출처, 칸 고르기, 공격·피격 신호, 배율
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GameEvent, Who } from '../../src/core/index';
import {
  attackStrikeMs,
  cueFor,
  dotScale,
  FIELD_DOT,
  FIELD_DOT_FULL_HEIGHT,
  fieldDotHeightFrac,
  frameAt,
  msToNextFrame,
} from '../../src/ui/art/fieldDot';
import { eventDuration } from '../../src/ui/playback';
import { packableIds } from '../../src/ui/spritePack';

/** PNG 머리에서 가로·세로 */
function pngSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

describe('필드 도트 시트', () => {
  const ids = Object.keys(FIELD_DOT);

  it('파트너 여섯 계열과 모든 적(D-리퍼 계열 포함)이 있고 이름이 모두 파트너 형태·적 id', () => {
    const lines = {
      terriermon: ['terriermon', 'gargomon', 'rapidmon', 'megagargomon'],
      guilmon: ['guilmon', 'growlmon', 'wargrowlmon', 'gallantmon', 'megidramon'],
      renamon: ['renamon', 'kyubimon', 'taomon', 'sakuyamon'],
      impmon: ['impmon', 'beelzemon'],
      monodramon: ['monodramon', 'strikedramon', 'cyberdramon', 'justimon'],
      liollmon: ['liollmon', 'leomon', 'panjyamon', 'saberleomon'],
      enemies: [
        'goblimon',
        'vilemon',
        'allomon',
        'icedevimon',
        'musyamon',
        'gekomon',
        'kuwagamon',
        'pico_devimon',
        'unimon',
        'vajramon',
        'zhuqiaomon',
        'gotsumon',
      ],
      enemiesVb: [
        'gorillamon',
        'harpymon',
        'thunderbirdmon',
        'mihiramon',
        'piddomon',
        'sandiramon',
      ],
      reapers: [
        'reaper_searcher',
        'reaper_creeper',
        'reaper_paranoia',
        'reaper_horn_striker',
        'reaper_optimizer',
        'd_reaper',
      ],
    };
    for (const id of Object.values(lines).flat()) expect(ids, id).toContain(id);
    const known = new Set(packableIds());
    for (const id of ids) expect(known.has(id), id).toBe(true);
  });

  it('그림마다 SOURCES.md에 출처가 있음', () => {
    const sources = readFileSync('src/ui/art/fielddot/SOURCES.md', 'utf8');
    for (const id of ids) expect(sources, id).toContain(`| \`${id}\` |`);
  });

  it('PNG 크기가 칸 수와 맞고, 네 동작 범위가 칸 안에 있으며, 몸 범위가 칸 안', () => {
    for (const [id, s] of Object.entries(FIELD_DOT)) {
      const png = pngSize(`src/ui/art/fielddot/${id}.png`);
      expect(png.w, id).toBe(s.w * s.frames.length);
      expect(png.h, id).toBe(s.h);
      for (const tag of ['idle', 'run', 'attack', 'hit'] as const) {
        const r = s.tags[tag];
        expect(r, `${id} ${tag}`).toBeDefined();
        expect(r![0]).toBeLessThanOrEqual(r![1]);
        expect(r![1]).toBeLessThan(s.frames.length);
      }
      expect(s.body.feet, id).toBeLessThanOrEqual(s.h);
      expect(s.body.height, id).toBeGreaterThan(0);
      expect(s.body.cx, id).toBeGreaterThan(0);
      expect(s.body.cx, id).toBeLessThan(s.w);
    }
  });
});

describe('frameAt', () => {
  const sheet = {
    frames: [{ ms: 100 }, { ms: 100 }, { ms: 50 }, { ms: 50 }, { ms: 200 }],
    tags: { idle: [0, 1] as [number, number], attack: [2, 4] as [number, number] },
  };

  it('반복: 시간이 지나면 처음 칸으로 돌아옴', () => {
    expect(frameAt(sheet, 'idle', 0, true).frame).toBe(0);
    expect(frameAt(sheet, 'idle', 150, true).frame).toBe(1);
    expect(frameAt(sheet, 'idle', 250, true).frame).toBe(0);
  });

  it('한 번: 끝 칸에 멈추고 done', () => {
    expect(frameAt(sheet, 'attack', 0, false)).toEqual({ frame: 2, done: false });
    expect(frameAt(sheet, 'attack', 60, false)).toEqual({ frame: 3, done: false });
    expect(frameAt(sheet, 'attack', 299, false)).toEqual({ frame: 4, done: false });
    expect(frameAt(sheet, 'attack', 300, false)).toEqual({ frame: 4, done: true });
  });

  it('없는 동작은 idle로', () => {
    expect(frameAt(sheet, 'hit', 0, false).frame).toBe(0);
  });
});

describe('cueFor', () => {
  const damage = (source: 'player' | number, target: 'player' | number) =>
    ({
      type: 'damage',
      source,
      target,
      amount: 5,
      blocked: 0,
      tempHpLost: 0,
      hpLost: 5,
      attrMult: 1,
    }) as const;

  const item = (event: GameEvent, windup?: { who: Who; leadMs: number }) => ({ event, windup });

  it('피해를 주면 공격, 받으면 피격, 상관없으면 없음', () => {
    expect(cueFor(item(damage('player', 0)), 'player')).toEqual({ kind: 'attack' });
    expect(cueFor(item(damage('player', 0)), 0)).toEqual({ kind: 'hit' });
    expect(cueFor(item(damage(1, 'player')), 1)).toEqual({ kind: 'attack' });
    expect(cueFor(item(damage(1, 'player')), 0)).toBeNull();
    expect(cueFor(item({ type: 'healed', amount: 3 }), 'player')).toBeNull();
    expect(cueFor(null, 'player')).toBeNull();
  });

  it('곧 피해를 줄 쪽에는 미리 신호(windup)와 남은 시간, 다른 쪽에는 없음', () => {
    const played = item(
      { type: 'cardPlayed', cardUid: 3, targetIndex: 0 },
      { who: 'player', leadMs: 420 },
    );
    expect(cueFor(played, 'player')).toEqual({ kind: 'windup', leadMs: 420 });
    expect(cueFor(played, 0)).toBeNull();
  });
});

describe('공격 박자 (타격 칸을 피해 숫자에 맞춤)', () => {
  const sheet = {
    frames: [{ ms: 100 }, { ms: 100 }, { ms: 170 }, { ms: 110 }, { ms: 100 }, { ms: 160 }],
    tags: { idle: [0, 1] as [number, number], attack: [2, 5] as [number, number] },
  };

  it('타격 칸은 공격 동작의 셋째 칸: 앞 두 칸의 시간 뒤', () => {
    expect(attackStrikeMs(sheet)).toBe(280);
    expect(attackStrikeMs({ frames: sheet.frames, tags: { attack: [2, 3] } })).toBe(170); // 두 칸뿐이면 끝 칸
    expect(attackStrikeMs({ frames: sheet.frames, tags: {} })).toBe(0);
  });

  it('모든 시트의 타격 칸이 보통 속도의 카드 내기·적 행동 시간 안에 옴 (미리 시작할 수 있음)', () => {
    const lead = Math.min(
      eventDuration({ type: 'cardPlayed', cardUid: 0 }, 'normal'),
      eventDuration({ type: 'enemyMoved', enemyIndex: 0, moveId: 'x' }, 'normal'),
    );
    for (const [id, s] of Object.entries(FIELD_DOT)) {
      expect(attackStrikeMs(s), id).toBeGreaterThan(0);
      expect(attackStrikeMs(s), id).toBeLessThanOrEqual(lead);
    }
  });

  it('msToNextFrame: 지금 칸이 바뀌기까지 남은 시간, 한 번 트는 동작이 끝나면 Infinity', () => {
    expect(msToNextFrame(sheet, 'idle', 0, true)).toBe(100);
    expect(msToNextFrame(sheet, 'idle', 130, true)).toBe(70);
    expect(msToNextFrame(sheet, 'idle', 230, true)).toBe(70); // 반복
    expect(msToNextFrame(sheet, 'attack', 200, false)).toBe(80);
    expect(msToNextFrame(sheet, 'attack', 540, false)).toBe(Infinity);
    // 칸을 고르는 frameAt과 같은 경계
    for (let t = 0; t < 600; t += 7) {
      const now = frameAt(sheet, 'attack', t, false);
      const left = msToNextFrame(sheet, 'attack', t, false);
      if (!Number.isFinite(left)) continue;
      expect(frameAt(sheet, 'attack', t + left - 1, false).frame).toBe(now.frame);
      // 경계에서 칸이 바뀌거나, 끝 칸이면 동작이 끝남
      const next = frameAt(sheet, 'attack', t + left, false);
      expect(next.frame !== now.frame || next.done).toBe(true);
    }
  });
});

describe('dotScale', () => {
  const body = { cx: 10, feet: 20, width: 20, height: 20 };

  it('몸 키가 상자 높이 × 비율이 되게, 기기 픽셀 정수배로', () => {
    expect(dotScale(body, 200, 100, 1, 1)).toBe(5);
    expect(dotScale(body, 200, 100, 0.55, 1)).toBe(3); // 2.75 → 3
    expect(dotScale(body, 200, 100, 0.55, 2)).toBe(3); // 2.75 × 2 = 5.5기기 픽셀 → 6 → 3 CSS px
    expect(dotScale(body, 200, 100, 0.6, 2)).toBe(3); // 3 × 2 = 6
    expect(dotScale(body, 200, 100, 0.65, 2)).toBe(3.5); // 3.25 × 2 = 6.5 → 7 → 3.5
  });

  it('너비가 넘치면 너비에 맞추고, 최소 1기기 픽셀', () => {
    expect(dotScale(body, 40, 100, 1, 1)).toBe(2);
    expect(dotScale(body, 1, 1, 1, 1)).toBe(1);
  });
});

describe('fieldDotHeightFrac', () => {
  it('모든 필드 도트를 같은 도트 크기로: 몸 키 / 기준 키, 최대 1', () => {
    expect(fieldDotHeightFrac({ body: { cx: 0, feet: 0, width: 1, height: 20 } })).toBe(
      20 / FIELD_DOT_FULL_HEIGHT,
    );
    expect(fieldDotHeightFrac({ body: { cx: 0, feet: 0, width: 1, height: 80 } })).toBe(1);
    // 성장기(테리어몬)가 성숙기(가고몬)보다 작게
    expect(fieldDotHeightFrac(FIELD_DOT.terriermon!)).toBeLessThan(
      fieldDotHeightFrac(FIELD_DOT.gargomon!),
    );
  });
});
