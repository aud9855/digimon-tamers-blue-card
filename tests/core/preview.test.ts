// 예상 피해와 받을 피해 (카드를 고른 화면, 턴 끝 전)
import { describe, expect, it } from 'vitest';
import { getLegalActions, previewAttack, previewIncoming } from '../../src/core/index';
import type { CardDef, Effect, GameState } from '../../src/core/types';
import { constants, getCards, getEnemies } from '../../src/data/index';
import {
  act,
  battleOf,
  eventsOf,
  handUid,
  makeBattle,
  type BattleOptions,
} from '../helpers/battle';

function damageTargets(effects: readonly Effect[]): string[] {
  return effects.flatMap((e) => {
    if (e.op === 'damage') return [e.target];
    if ('then' in e) {
      return [...damageTargets(e.then), ...damageTargets('else' in e ? (e.else ?? []) : [])];
    }
    return [];
  });
}
const attackCards = getCards().filter((c) => damageTargets(c.base.effects).length > 0);
const isRandom = (c: CardDef) => damageTargets(c.base.effects).includes('randomEnemy');

const VULN = { strength: 0, weak: 0, vulnerable: 2 };
/** 백신·데이터·없음 적이 섞인 전투 (길몬은 바이러스) */
const ENEMIES = ['harpymon', 'allomon', 'mihiramon'];
const cases: (BattleOptions & { name: string })[] = [
  { name: '보통' },
  { name: '힘 3', statuses: { strength: 3 } },
  { name: '약화', statuses: { weak: 1 } },
  { name: '적 취약', enemyOverrides: [{ statuses: VULN }, { statuses: VULN }] },
  { name: '적 실드', enemyOverrides: [{ shield: 4 }, { shield: 400 }, { shield: 1 }] },
  { name: '완전체, 앞에 3장', stage: 'ultimate', maxStage: 'mega', cardsPlayedThisTurn: 3 },
  { name: '쓰러질 만큼 적은 HP', enemyOverrides: [{ hp: 3 }, { hp: 5 }, { hp: 1 }] },
  { name: '적 하나', enemies: ['allomon'] },
];

function battleWith(card: CardDef, upgraded: boolean, c: BattleOptions): GameState {
  const enemies = c.enemies ?? ENEMIES;
  return makeBattle({
    ...c,
    enemies,
    enemyOverrides: enemies.map((_, i) => ({ hp: 900, maxHp: 900, ...c.enemyOverrides?.[i] })),
    hand: [card.id + (upgraded ? '+' : ''), 'strike'],
    drawPile: ['strike', 'strike', 'strike'],
    memory: 9,
    maxMemory: 9,
    hp: 60,
    maxHp: 60,
  });
}

describe('예상 피해', () => {
  it('무작위 대상 카드에는 다른 대상의 피해가 섞여 있지 않다 (섞이면 previewAttack을 고쳐야 함)', () => {
    expect(attackCards.length).toBeGreaterThan(40);
    for (const card of getCards()) {
      for (const face of [card.base, card.upgraded]) {
        const targets = new Set(damageTargets(face.effects));
        if (targets.has('randomEnemy')) expect([...targets], card.id).toEqual(['randomEnemy']);
      }
    }
  });

  it('모든 공격 카드에서 미리 본 값이 실제 damage 값과 같다', () => {
    let checked = 0;
    for (const card of attackCards) {
      for (const upgraded of [false, true]) {
        for (const c of cases) {
          const state = battleWith(card, upgraded, c);
          if (isRandom(card) && battleOf(state).enemies.length > 1) continue;
          const uid = handUid(state, card.id);
          const before = JSON.stringify(state);
          const previews = previewAttack(state, uid);
          expect(JSON.stringify(state)).toBe(before); // 받은 상태를 고치지 않음
          const label = `${card.id}${upgraded ? '+' : ''}, ${c.name}`;
          const plays = getLegalActions(state).filter(
            (a) => a.type === 'playCard' && a.cardUid === uid,
          );
          expect(plays.length, label).toBeGreaterThan(0);
          for (const play of plays) {
            if (play.type !== 'playCard') continue;
            const { events } = act(state, play);
            const seen =
              play.targetIndex === undefined ? battleOf(state).enemies.keys() : [play.targetIndex];
            for (const i of seen) {
              const hits = eventsOf(events, 'damage').filter((e) => e.target === i);
              const preview = previews.find((p) => p.enemyIndex === i);
              if (hits.length === 0) {
                expect(preview, label).toBeUndefined();
                continue;
              }
              expect(preview, label).toEqual({
                enemyIndex: i,
                damage: hits.reduce((n, h) => n + h.amount, 0),
                hpLost: hits.reduce((n, h) => n + h.hpLost, 0),
                attrMult: hits[0]!.attrMult,
                kills: eventsOf(events, 'enemyDied').some((e) => e.enemyIndex === i),
              });
              checked++;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('무작위 대상 카드는 한 번의 피해와 횟수만 알려 주고, 난수가 달라도 같다', () => {
    const cards = attackCards.filter(isRandom);
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      for (const c of cases.filter((x) => !x.enemies && !x.name.startsWith('쓰러질'))) {
        const state = battleWith(card, false, c);
        const uid = handUid(state, card.id);
        const previews = previewAttack(state, uid);
        expect(previews.map((p) => p.enemyIndex)).toEqual([0, 1, 2]);
        for (let seed = 1; seed <= 5; seed++) {
          const other = { ...state, rng: { ...state.rng, battle: seed * 7919 } };
          expect(previewAttack(other, uid)).toEqual(previews);
          const hits = eventsOf(act(other, { type: 'playCard', cardUid: uid }).events, 'damage');
          for (const p of previews) {
            expect(p.randomHits, card.id).toBe(hits.length);
            expect(p.kills).toBe(false);
          }
          for (const h of hits) {
            expect(h.amount, `${card.id}, ${c.name}`).toBe(previews[h.target as number]!.damage);
          }
        }
      }
    }
  });

  it('쓰러진 적은 빼고, 피해가 없는 카드나 손패에 없는 카드는 빈 목록', () => {
    const state = makeBattle({
      enemies: ENEMIES,
      enemyOverrides: [{ alive: false, hp: 0 }],
      hand: ['strike', 'guard'],
    });
    expect(previewAttack(state, handUid(state, 'strike')).map((p) => p.enemyIndex)).toEqual([1, 2]);
    expect(previewAttack(state, handUid(state, 'guard'))).toEqual([]);
    expect(previewAttack(state, -1)).toEqual([]);
  });
});

describe('받을 피해', () => {
  const incoming: (BattleOptions & { name: string })[] = [
    { name: '보통' },
    { name: '내 취약 1 (턴 끝에 사라짐)', statuses: { vulnerable: 1 } },
    { name: '내 취약 2', statuses: { vulnerable: 2 } },
    { name: '당겨쓴 메모리 2', memory: -2 },
    { name: '실드와 임시 HP', shield: 7, tempHp: 3 },
    { name: '해저드 10', hazard: 10 },
  ];

  it('모든 적 행동에서, 적이 둘일 때도 실제 적 턴의 값과 같다', () => {
    let checked = 0;
    for (const enemy of getEnemies()) {
      for (const move of enemy.moves) {
        for (const c of incoming) {
          const state = makeBattle({
            ...c,
            enemies: [enemy.id, 'harpymon'],
            enemyOverrides: [{ intentMoveId: move.id }],
            hp: 900,
            maxHp: 900,
          });
          const before = JSON.stringify(state);
          const preview = previewIncoming(state);
          expect(JSON.stringify(state)).toBe(before);
          const hits = eventsOf(act(state, { type: 'endTurn' }).events, 'damage').filter(
            (e) => e.target === 'player',
          );
          expect(preview, `${enemy.id}/${move.id}, ${c.name}`).toEqual({
            damage: hits.reduce((n, h) => n + h.amount, 0),
            hpLost: hits.reduce((n, h) => n + h.hpLost, 0),
            lethal: false,
          });
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(400);
  });

  it('쓰러질 공격이면 lethal이고 피해 합은 끝까지 센다. 실드로 살면 lethal이 아니다', () => {
    const opts = { enemies: ['harpymon', 'harpymon'] };
    const full = previewIncoming(makeBattle({ ...opts, hp: 900, maxHp: 900 }))!;
    expect(previewIncoming(makeBattle({ ...opts, hp: 1 }))).toEqual({ ...full, lethal: true });
    const exact = makeBattle({ ...opts, hp: full.hpLost });
    expect(previewIncoming(exact)!.lethal).toBe(true);
    expect(act(exact, { type: 'endTurn' }).state.phase).toBe('runLost');
    const alive = makeBattle({ ...opts, hp: full.hpLost, shield: 1 });
    expect(previewIncoming(alive)!.lethal).toBe(false);
    expect(act(alive, { type: 'endTurn' }).state.phase).toBe('battle');
  });

  it('폭주 중이면 다음 턴 시작에 잃을 HP까지 센다 (공격을 모두 막거나 공격이 없어도)', () => {
    const rampaging = (hp: number, intentMoveId: string, shield = 0) => {
      const state = makeBattle({
        enemies: ['mihiramon'],
        enemyOverrides: [{ intentMoveId }],
        stage: 'ultimate',
        maxStage: 'ultimate',
        hp,
        shield,
      });
      battleOf(state).rampage = true;
      return state;
    };
    const loss = constants.RAMPAGE_HP_LOSS;
    for (const [move, shield] of [
      ['crouch', 0],
      ['claw_flurry', 999],
    ] as const) {
      const dying = rampaging(loss, move, shield);
      expect(previewIncoming(dying)).toMatchObject({ hpLost: loss, lethal: true });
      expect(act(dying, { type: 'endTurn' }).state.phase).toBe('runLost');
      const alive = rampaging(loss + 1, move, shield);
      expect(previewIncoming(alive)).toMatchObject({ hpLost: loss, lethal: false });
      expect(act(alive, { type: 'endTurn' }).state.run!.hp).toBe(1);
    }
  });

  it('공격하는 적이 없거나 전투가 아니면 null', () => {
    const state = makeBattle({
      enemies: ['mihiramon'],
      enemyOverrides: [{ intentMoveId: 'crouch' }],
    });
    expect(previewIncoming(state)).toBeNull();
    expect(previewIncoming({ ...state, phase: 'map', battle: null })).toBeNull();
  });
});
