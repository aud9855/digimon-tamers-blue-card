import { afterEach, describe, expect, it } from 'vitest';
import type { Effect, FormPassive, Rarity, TamerId } from '../../src/core/types';
import {
  constants,
  getAllEncounters,
  getCard,
  getCards,
  getChip,
  getAffixes,
  getChips,
  getEnemies,
  getEnemy,
  getEncounters,
  getEvents,
  getForm,
  getForms,
  getTamer,
  getTamers,
  meta,
  overrideRegistry,
} from '../../src/data/index';

function countBy<T>(items: readonly T[], key: (item: T) => string): Record<string, number> {
  const result: Record<string, number> = {};
  for (const item of items) {
    const k = key(item);
    result[k] = (result[k] ?? 0) + 1;
  }
  return result;
}

/** 조건 효과 안쪽까지 모든 효과를 펼칩니다. */
function flatten(effects: readonly Effect[]): Effect[] {
  return effects.flatMap((e) =>
    e.op === 'ifStage' || e.op === 'ifEvolvedThisTurn' || e.op === 'ifPlayedThisTurn'
      ? [e, ...flatten(e.then), ...flatten(e.else ?? [])]
      : e.op === 'ifNthCardThisTurn'
        ? [e, ...flatten(e.then)]
        : [e],
  );
}

function expectUniqueIds(list: readonly { id: string }[]): void {
  const ids = list.map((x) => x.id);
  expect(new Set(ids).size).toBe(ids.length);
}

const ID_PATTERN = /^[a-z][a-z0-9_]*$/;
const REWARD_RARITIES: Rarity[] = ['common', 'uncommon', 'rare'];

describe('콘텐츠 개수 (02 9절, 12절)', () => {
  it('카드: 기본 9, 일반 40, 고급 29, 희귀 19, 필살기 17, 저주 2 (동료 4장 포함)', () => {
    const all = getCards();
    expect(all).toHaveLength(116);
    expect(countBy(all, (c) => c.rarity)).toEqual({
      basic: 9,
      common: 40,
      uncommon: 29,
      rare: 19,
      special: 19,
    });
    expect(all.filter((c) => c.type === 'signature')).toHaveLength(17);
    expect(all.filter((c) => c.type === 'curse')).toHaveLength(2);
  });

  it('형태 23 (폭주 1 포함), 적 24, 조우 39, 칩 32 (보스 칩 8), 이벤트 30, 테이머 6, 기세 6', () => {
    expect(getForms()).toHaveLength(23);
    expect(getEnemies()).toHaveLength(24);
    expect(getAllEncounters()).toHaveLength(39);
    expect(getChips()).toHaveLength(32);
    expect(getChips().filter((c) => c.boss)).toHaveLength(8);
    expect(getAffixes()).toHaveLength(6);
    expect(getEvents()).toHaveLength(30);
    expect(getTamers()).toHaveLength(6);
  });

  it('막마다 조우: 쉬움 4, 보통 6, 강적 2, 보스 1 (02 9.4, 12.10)', () => {
    for (const act of [1, 2, 3]) {
      expect(getEncounters(act, 'easy')).toHaveLength(4);
      expect(getEncounters(act, 'normal')).toHaveLength(6);
      expect(getEncounters(act, 'elite')).toHaveLength(2);
      expect(getEncounters(act, 'boss')).toHaveLength(1);
    }
  });

  it('모든 이벤트의 모든 선택지에 얻는 것이 있음 (02 24.3)', () => {
    for (const event of getEvents()) {
      expect(event.choices.length, event.id).toBeGreaterThanOrEqual(2);
      for (const choice of event.choices) {
        const gains = choice.effects.filter(
          (e) =>
            e.op !== 'loseHp' &&
            !(e.op === 'changeMaxHp' && e.amount < 0) &&
            !(e.op === 'addCard' && getCard(e.cardId).type === 'curse'),
        );
        expect(gains.length, `${event.id} "${choice.label}"`).toBeGreaterThan(0);
      }
    }
  });

  it('막마다 이벤트가 하나 이상 (02 12.1)', () => {
    for (let act = 1; act <= constants.ACT_COUNT; act++) {
      expect(getEvents().filter((e) => e.acts.includes(act)).length).toBeGreaterThan(0);
    }
  });
});

describe('id (03 6절)', () => {
  it('종류마다 id가 겹치지 않는다', () => {
    expectUniqueIds(getCards());
    expectUniqueIds(getForms());
    expectUniqueIds(getEnemies());
    expectUniqueIds(getAllEncounters());
    expectUniqueIds(getChips());
    expectUniqueIds(getEvents());
    expectUniqueIds(getTamers());
    for (const enemy of getEnemies()) expectUniqueIds(enemy.moves);
  });

  it('id는 영문 소문자와 밑줄', () => {
    const all = [
      ...getCards(),
      ...getForms(),
      ...getEnemies(),
      ...getAllEncounters(),
      ...getChips(),
      ...getEvents(),
      ...getTamers(),
    ];
    for (const item of all) expect(item.id).toMatch(ID_PATTERN);
  });

  it('모든 형태에 패시브가 있고, 같은 계열은 같은 종류 (02 18절)', () => {
    const kindOf = (passive: FormPassive | undefined) =>
      Object.keys(passive ?? {})
        .filter((k) => k !== 'name')
        .join();
    const byLine = new Map<string, Set<string>>();
    for (const form of getForms()) {
      expect(kindOf(form.passive), form.id).not.toBe('');
      byLine.set(form.line, (byLine.get(form.line) ?? new Set()).add(kindOf(form.passive)));
    }
    for (const [line, kinds] of byLine) expect(kinds.size, line).toBe(1);
    // 계열끼리는 서로 다른 싸우는 법
    expect(new Set([...byLine.values()].map((k) => [...k][0])).size).toBe(byLine.size);
  });

  it('계열과 단계마다 형태가 하나뿐', () => {
    const keys = getForms()
      .filter((f) => !f.rampage)
      .map((f) => `${f.line}/${f.stage}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('참조하는 id가 모두 있다', () => {
  it('조우 → 적', () => {
    for (const enc of getAllEncounters()) {
      expect(enc.enemies.length).toBeGreaterThan(0);
      for (const id of enc.enemies) expect(() => getEnemy(id)).not.toThrow();
    }
  });

  it('형태 → 필살기 카드', () => {
    for (const form of getForms()) {
      if (form.signatureCardId) {
        expect(getCard(form.signatureCardId).type).toBe('signature');
      }
    }
  });

  it('테이머 → 시작 덱 카드, 시작 칩, 성장기 형태', () => {
    for (const tamer of getTamers()) {
      for (const id of tamer.startDeck) expect(() => getCard(id)).not.toThrow();
      for (const id of tamer.startChips) expect(() => getChip(id)).not.toThrow();
      expect(() => getForm(tamer.line, 'rookie')).not.toThrow();
      expect(() => getForm(tamer.line, tamer.startMaxStage)).not.toThrow();
    }
  });

  it('이벤트 → 카드', () => {
    for (const ev of getEvents()) {
      for (const choice of ev.choices) {
        for (const effect of choice.effects) {
          if (effect.op === 'addCard') expect(() => getCard(effect.cardId)).not.toThrow();
        }
      }
    }
  });

  it('적 → 카드, 카드·칩 효과 → 카드', () => {
    for (const enemy of getEnemies()) {
      for (const move of enemy.moves) {
        for (const effect of move.effects) {
          if (effect.op === 'addCard') expect(() => getCard(effect.cardId)).not.toThrow();
        }
      }
    }
    const allEffects = [
      ...getCards().flatMap((c) => [...flatten(c.base.effects), ...flatten(c.upgraded.effects)]),
      ...getChips().flatMap((c) => flatten(c.effects ?? [])),
    ];
    for (const effect of allEffects) {
      if (effect.op === 'addCard') expect(() => getCard(effect.cardId)).not.toThrow();
    }
  });
});

describe('적', () => {
  it('페이즈의 순환·onEnter 행동 id가 그 적의 행동에 있다', () => {
    for (const enemy of getEnemies()) {
      const moveIds = new Set(enemy.moves.map((m) => m.id));
      expect(enemy.phases.length).toBeGreaterThan(0);
      for (const phase of enemy.phases) {
        expect(phase.cycle.length).toBeGreaterThan(0);
        for (const id of phase.cycle) expect(moveIds.has(id)).toBe(true);
        if (phase.onEnter) expect(moveIds.has(phase.onEnter)).toBe(true);
      }
    }
  });

  it('카드 고르기 효과는 선택지 맨 끝에 하나만, 카드 보상 고르기와 함께 두지 않음 (02 14.2)', () => {
    const PICK = new Set(['removeCard', 'upgradeCard']);
    for (const event of getEvents()) {
      for (const choice of event.choices) {
        const ops = choice.effects.map((e) => e.op);
        const picks = ops.filter((op) => PICK.has(op));
        expect(picks.length, `${event.id} ${choice.label}`).toBeLessThanOrEqual(1);
        if (picks.length === 1) {
          expect(PICK.has(ops[ops.length - 1] ?? ''), `${event.id} 맨 끝`).toBe(true);
          expect(ops.includes('offerCards'), `${event.id} offerCards`).toBe(false);
        }
      }
    }
    // 테이머의 시작 효과에는 두지 않음 (이벤트 국면이 아니므로)
    for (const tamer of getTamers()) {
      for (const e of tamer.startEffects) expect(PICK.has(e.op), tamer.id).toBe(false);
    }
  });

  it('반응의 행동 id가 그 적의 행동에 있고, HP 비율은 0~1 (02 14.1)', () => {
    for (const enemy of getEnemies()) {
      const moveIds = new Set(enemy.moves.map((m) => m.id));
      for (const r of enemy.reactions ?? []) {
        expect(moveIds.has(r.move), `${enemy.id}.${r.move}`).toBe(true);
        if ('playerHpAtMostPct' in r.when) {
          expect(r.when.playerHpAtMostPct).toBeGreaterThan(0);
          expect(r.when.playerHpAtMostPct).toBeLessThan(1);
        }
      }
    }
  });

  it('마지막 페이즈가 아닌 페이즈만 untilHpPct를 가진다', () => {
    for (const enemy of getEnemies()) {
      enemy.phases.forEach((phase, i) => {
        const isLast = i === enemy.phases.length - 1;
        if (isLast) expect(phase.untilHpPct).toBeUndefined();
        else expect(phase.untilHpPct).toBeGreaterThan(0);
      });
    }
  });

  it('보스는 속성 none', () => {
    for (const enemy of getEnemies().filter((e) => e.tier === 'boss')) {
      expect(enemy.attribute).toBe('none');
    }
  });

  it('조우의 난이도와 적의 구분이 맞다', () => {
    for (const enc of getAllEncounters()) {
      const expected = enc.tier === 'elite' ? 'elite' : enc.tier === 'boss' ? 'boss' : 'normal';
      for (const id of enc.enemies) expect(getEnemy(id).tier).toBe(expected);
    }
  });

  it('막마다 일반 적 속성이 2:2:2', () => {
    const acts = new Set(getAllEncounters().map((e) => e.act));
    for (const act of acts) {
      const ids = new Set(
        getAllEncounters()
          .filter((e) => e.act === act && (e.tier === 'easy' || e.tier === 'normal'))
          .flatMap((e) => e.enemies),
      );
      const attrs = countBy([...ids], (id) => getEnemy(id).attribute);
      expect(attrs).toEqual({ vaccine: 2, data: 2, virus: 2 });
    }
  });

  it('막마다 쉬움·보통·강적·보스 조우가 하나 이상', () => {
    for (let act = 1; act <= constants.ACT_COUNT; act++) {
      for (const tier of ['easy', 'normal', 'elite', 'boss'] as const) {
        expect(getEncounters(act, tier).length).toBeGreaterThan(0);
      }
    }
  });
});

describe('카드', () => {
  it('모든 카드에 두 면이 있다', () => {
    for (const card of getCards()) {
      expect(card.base).toBeDefined();
      expect(card.upgraded).toBeDefined();
      expect(card.base.cost).toBeGreaterThanOrEqual(0);
      expect(card.upgraded.cost).toBeGreaterThanOrEqual(0);
    }
  });

  it('필살기는 두 면 모두 retain을 가진다', () => {
    for (const card of getCards().filter((c) => c.type === 'signature')) {
      expect(card.base.keywords).toContain('retain');
      expect(card.upgraded.keywords).toContain('retain');
    }
  });

  it('필살기·저주는 special 희귀도이고 풀이 none (02 4.1)', () => {
    for (const card of getCards()) {
      const special = card.type === 'signature' || card.type === 'curse';
      expect(card.rarity === 'special').toBe(special);
      if (special) expect(card.pool).toBe('none');
    }
  });

  it('보상에 나오는 희귀도마다 테이머 풀 카드가 3장 이상', () => {
    for (const tamer of getTamers()) {
      for (const rarity of REWARD_RARITIES) {
        const pool = getCards().filter(
          (c) => c.rarity === rarity && (c.pool === tamer.id || c.pool === 'neutral'),
        );
        expect(pool.length).toBeGreaterThanOrEqual(constants.CARD_OFFER_SIZE);
      }
    }
  });

  it('공용 카드는 타격·방어와 플러그인류 (02 12.8)', () => {
    const neutral = getCards()
      .filter((c) => c.pool === 'neutral')
      .map((c) => c.id)
      .sort();
    expect(neutral).toEqual(
      [
        'attack_plugin',
        'charge',
        'defense_plugin',
        'guard',
        'recovery_floppy',
        'speed_plugin',
        'strike',
        'juri',
        'kazu',
        'kenta',
        'calumon',
      ].sort(),
    );
  });

  it('테이머의 시작 덱은 그 테이머 풀이나 공용 카드', () => {
    for (const tamer of getTamers()) {
      for (const id of tamer.startDeck) {
        const pool: TamerId | 'neutral' | 'none' = getCard(id).pool;
        expect([tamer.id, 'neutral']).toContain(pool);
      }
    }
  });

  it('테이머마다 자기 계열의 성장기와 궁극체 형태가 있음 (임프몬 계열은 이 둘뿐, 02 13.3)', () => {
    for (const tamer of getTamers()) {
      for (const stage of ['rookie', 'mega'] as const) {
        expect(() => getForm(tamer.line, stage)).not.toThrow();
      }
    }
  });

  it('효과의 수치가 0 이상 정수이고 hits는 1 이상', () => {
    for (const card of getCards()) {
      for (const e of [...flatten(card.base.effects), ...flatten(card.upgraded.effects)]) {
        if ('amount' in e) expect(Number.isInteger(e.amount) && e.amount >= 0).toBe(true);
        if ('count' in e) expect(Number.isInteger(e.count) && e.count >= 1).toBe(true);
        if (e.op === 'damage' && e.hits !== undefined) expect(e.hits).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe('칩', () => {
  it('발동 시점과 효과가 함께 있거나, 수치 보정만 있다', () => {
    for (const chip of getChips()) {
      const triggered = chip.trigger !== undefined;
      expect(triggered).toBe((chip.effects?.length ?? 0) > 0);
      expect(triggered || chip.modifiers !== undefined).toBe(true);
    }
  });

  it('동료 효과는 target enemy를 쓰지 않고, 수치 보정은 evolveCostDelta만 (02 12.6)', () => {
    for (const card of getCards().filter((c) => c.type === 'companion')) {
      for (const face of [card.base, card.upgraded]) {
        expect(face.companion).toBeDefined();
        for (const e of flatten(face.companion?.effects ?? [])) {
          if ('target' in e) expect(e.target).not.toBe('enemy');
        }
        expect(Object.keys(face.companion?.modifiers ?? {})).toEqual(
          face.companion?.modifiers ? ['evolveCostDelta'] : [],
        );
      }
    }
  });

  it('시작 칩: 처음 3개 + 해금 3개 (02 12.7, 13.5)', () => {
    expect(
      getChips()
        .filter((c) => c.start)
        .map((c) => c.id),
    ).toEqual([...meta.baseStartChips, ...meta.startChipUnlockOrder]);
    expect(meta.baseStartChips).toEqual(['card_reader', 'guard_chip', 'bit_scanner']);
  });

  it('메타 데이터의 id가 모두 있음 (02 13.5, 15.2, 16.1)', () => {
    const listed = [
      ...meta.baseTamers,
      ...meta.firstWinTamers,
      ...meta.secondWinTamers,
      ...meta.thirdWinTamers,
    ];
    for (const id of listed) expect(() => getTamer(id)).not.toThrow();
    expect(new Set(listed).size).toBe(getTamers().length);
    expect(listed).toHaveLength(getTamers().length);
  });

  it('ifNthCardThisTurn은 onCardPlayed 칩에서만 (02 4.3)', () => {
    const nth = (effects: readonly Effect[]) =>
      flatten(effects).some((e) => e.op === 'ifNthCardThisTurn');
    for (const card of getCards()) {
      for (const face of [card.base, card.upgraded]) {
        expect(nth(face.effects)).toBe(false);
        expect(nth(face.companion?.effects ?? [])).toBe(false);
      }
    }
    for (const chip of getChips()) {
      if (nth(chip.effects ?? [])) expect(chip.trigger).toBe('onCardPlayed');
    }
  });

  it("칩 효과는 target 'enemy'를 쓰지 않는다 (02 5절)", () => {
    for (const chip of getChips()) {
      for (const e of flatten(chip.effects ?? [])) {
        if ('target' in e) expect(e.target).not.toBe('enemy');
      }
    }
  });
});

describe('테이머·상수', () => {
  it('오유민 시작 덱: 타격 4, 방어 4, 파이어 볼 1, 록 브레이커 1 (02 8절)', () => {
    const [takato] = getTamers();
    expect(takato?.startDeck).toHaveLength(10);
    expect(countBy(takato?.startDeck ?? [], (id) => id)).toEqual({
      strike: 4,
      guard: 4,
      fire_ball: 1,
      rock_breaker: 1,
    });
  });

  it('지도 행 규칙이 MAP_ROWS개이고 가중치 칸 종류가 올바르다', () => {
    expect(constants.MAP_ROW_RULES).toHaveLength(constants.MAP_ROWS);
    for (const row of constants.MAP_ROW_RULES) {
      const total = Object.values(row.weights).reduce((a, b) => a + (b ?? 0), 0);
      expect(total).toBeGreaterThan(0);
      expect(row.weights.boss).toBeUndefined();
    }
  });
});

describe('overrideRegistry (03 8.1)', () => {
  let restore: (() => void) | null = null;
  afterEach(() => {
    restore?.();
    restore = null;
  });

  it('정의를 덧붙이고 같은 id는 바꾸며, 되돌리면 원래대로', () => {
    const originalStrike = getCard('strike');
    restore = overrideRegistry({
      cards: [
        { ...originalStrike, name: '바뀐 타격' },
        { ...originalStrike, id: 'test_card', name: '시험 카드' },
      ],
      constants: { ACT_COUNT: 7 },
    });
    expect(getCard('strike').name).toBe('바뀐 타격');
    expect(getCard('test_card').name).toBe('시험 카드');
    expect(constants.ACT_COUNT).toBe(7);

    restore();
    restore = null;
    expect(getCard('strike').name).toBe('타격');
    expect(() => getCard('test_card')).toThrow();
    expect(constants.ACT_COUNT).toBe(3);
  });

  it('없는 id를 찾으면 예외', () => {
    expect(() => getCard('no_such_card')).toThrow();
    expect(() => getEnemy('no_such_enemy')).toThrow();
    expect(() => getForm('no_such_line', 'rookie')).toThrow();
  });
});
