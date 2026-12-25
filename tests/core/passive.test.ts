// 형태 패시브 (02 18절). 수치는 데이터에서 읽어, 밸런스를 바꿔도 규칙만 확인합니다.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { playerHitDamage } from '../../src/core/battle/damage';
import { runEffects } from '../../src/core/battle/effects';
import { describeCard, describeGauge, describePassive } from '../../src/core/describe';
import { nextChain } from '../../src/core/passive';
import { previewAttack, previewIncoming } from '../../src/core/preview';
import type { Effect, FormDef, GameEvent, GameState, Stage } from '../../src/core/types';
import { getForm, getForms, getRampageForm, overrideRegistry } from '../../src/data/index';
import { act, battleOf, eventsOf, handUid, makeBattle, play } from '../helpers/battle';
import { baseFixtures } from '../helpers/fixtures';

let restore: () => void;
beforeEach(() => {
  restore = overrideRegistry(baseFixtures);
});
afterEach(() => restore());

const enemyHp = (state: GameState, i = 0) => battleOf(state).enemies[i]!.hp;
function part<K extends keyof NonNullable<FormDef['passive']>>(line: string, stage: Stage, key: K) {
  return getForm(line, stage).passive![key]!;
}
function run(state: GameState, effects: Effect[], targetIndex = 0): GameEvent[] {
  const events: GameEvent[] = [];
  runEffects(state, events, effects, { targetIndex });
  return events;
}
const endTurn = (s: GameState) => act(s, { type: 'endTurn' });

describe('과열 (02 18.2)', () => {
  it('공격 카드를 낸 뒤 열기가 올라 다음 공격이 세지고, 스킬은 올리지 않음', () => {
    const s0 = makeBattle({ hand: ['strike', 'strike', 'guard'], memory: 3 });
    const heat = part('guilmon', 'rookie', 'heat');
    const s1 = play(s0, 'strike', 0).state;
    expect(enemyHp(s1)).toBe(94); // 첫 타격에는 아직 열기가 없음
    expect(battleOf(s1).gauge).toBe(heat.perAttack);
    const s2 = play(s1, 'guard').state;
    expect(battleOf(s2).gauge).toBe(heat.perAttack);
    expect(enemyHp(play(s2, 'strike', 0).state)).toBe(94 - 6 - heat.damage * heat.perAttack);
  });

  it('턴 끝에 한도를 넘으면 HP를 잃고 크게 식음. 한도까지는 그대로', () => {
    const { limit, burnHp, coolTo } = part('guilmon', 'rookie', 'heat');
    const hot = makeBattle({ gauge: limit + 3, hp: 40 });
    expect(previewIncoming(hot)?.hpLost).toBe(burnHp);
    const after = endTurn(hot).state;
    expect(after.run?.hp).toBe(40 - burnHp);
    expect(battleOf(after).gauge).toBe(coolTo);
    expect(coolTo).toBeLessThan(limit);
    const safe = endTurn(makeBattle({ gauge: limit, hp: 40 })).state;
    expect(safe.run?.hp).toBe(40);
    expect(battleOf(safe).gauge).toBe(limit);
  });

  it('과열로 쓰러지면 패배', () => {
    const { limit } = part('guilmon', 'rookie', 'heat');
    expect(endTurn(makeBattle({ gauge: limit + 1, hp: 1 })).state.phase).toBe('runLost');
  });

  it('듀크몬은 HP를 잃지 않고 한도까지만 식고, 메기드라몬은 식지 않음', () => {
    const duke = part('guilmon', 'mega', 'heat');
    const s = endTurn(makeBattle({ stage: 'mega', gauge: duke.limit + 2, hp: 40 })).state;
    expect(s.run?.hp).toBe(40);
    expect(battleOf(s).gauge).toBe(duke.limit);

    const wild = getRampageForm('guilmon')!.passive!.heat!;
    const r = makeBattle({ stage: 'mega', gauge: wild.limit + 2, hp: 60, maxHp: 90 });
    battleOf(r).rampage = true;
    const { state, events } = endTurn(r);
    expect(battleOf(state).gauge).toBe(wild.limit + 2);
    expect(eventsOf(events, 'hpLost')[0]?.amount).toBe(wild.burnHp);
  });

  it('메가로그라우몬으로 진화하면 열기를 얻음', () => {
    const s = makeBattle({ stage: 'champion', maxStage: 'mega', memory: 3, gauge: 1 });
    const after = act(s, { type: 'evolve' }).state;
    expect(battleOf(after).gauge).toBe(1 + part('guilmon', 'ultimate', 'heat').onEvolve!);
  });

  it('비례 피해는 열기를 쓰기 전 값으로, 그 뒤 열기를 비움', () => {
    const s = makeBattle({ gauge: 4 });
    run(s, [
      { op: 'damage', amount: 10, target: 'enemy', amountPer: { source: 'heat', times: 3 } },
      { op: 'clearHeat' },
    ]);
    expect(enemyHp(s)).toBe(100 - (10 + 12 + 4));
    expect(battleOf(s).gauge).toBe(0);
  });
});

describe('연계와 여우불 (02 18.3)', () => {
  const rika = (opts: Parameters<typeof makeBattle>[0]) => makeBattle({ tamerId: 'rika', ...opts });

  const foxfires = (events: GameEvent[]) => eventsOf(events, 'damage').filter((e) => e.foxfire);
  /** 다음 스킬로 정한 장수를 채우는 상태 */
  const ready = (every: number) => ({ length: every - 1, attack: true });

  it('공격과 스킬을 번갈아 정한 장수째부터 이을 때마다 여우불이 나감', () => {
    const combo = part('renamon', 'rookie', 'combo');
    let s = rika({ hand: ['strike', 'guard', 'strike', 'guard', 'strike'], memory: 10 });
    ['strike', 'guard', 'strike', 'guard', 'strike'].forEach((id, i) => {
      const r = play(s, id, id === 'strike' ? 0 : undefined);
      expect(foxfires(r.events)).toHaveLength(i + 1 >= combo.every ? combo.shots : 0);
      expect(battleOf(r.state).chain?.length).toBe(i + 1);
      s = r.state;
    });
  });

  it('같은 종류를 이어 내면 1부터 다시 셈', () => {
    const { every } = part('renamon', 'rookie', 'combo');
    const s = rika({ hand: ['strike'], chain: ready(every) });
    const { state, events } = play(s, 'strike', 0);
    expect(foxfires(events)).toHaveLength(0);
    expect(battleOf(state).chain).toEqual({ length: 1, attack: true });
  });

  it('여우불은 지금 형태의 피해를 주고, 턴이 바뀌면 연계가 끊김', () => {
    const combo = part('renamon', 'rookie', 'combo');
    const { state } = play(rika({ hand: ['guard'], chain: ready(combo.every) }), 'guard');
    expect(enemyHp(state)).toBe(100 - combo.damage * combo.shots);
    expect(battleOf(endTurn(state).state).chain).toBeUndefined();
  });

  it('동료는 스킬, 필살기는 공격으로 셈', () => {
    const after = (type: Parameters<typeof nextChain>[1], attack: boolean) =>
      nextChain({ length: 1, attack }, type).length;
    expect(after('companion', true)).toBe(2);
    expect(after('companion', false)).toBe(1);
    expect(after('signature', false)).toBe(2);
    expect(after('signature', true)).toBe(1);
  });

  it('연계 패시브가 없는 형태는 세지 않음', () => {
    const { state } = play(makeBattle({ hand: ['guard'] }), 'guard');
    expect(battleOf(state).chain).toBeUndefined();
  });

  it('도사몬은 연계할 때 실드도 얻음', () => {
    const combo = part('renamon', 'ultimate', 'combo');
    const s = rika({
      stage: 'ultimate',
      hand: ['strike'],
      chain: { length: combo.every - 1, attack: false },
    });
    expect(battleOf(play(s, 'strike', 0).state).shield).toBe(combo.shield);
  });

  it('더해진 여우불은 전투 동안 남고 상태 줄에 보임', () => {
    const combo = part('renamon', 'rookie', 'combo');
    const s = rika({ hand: ['guard'], chain: ready(combo.every) });
    run(s, [{ op: 'gainFoxfire', amount: 2 }]);
    expect(describeGauge(s)?.extra).toBe(`스킬이면 여우불 ${combo.shots + 2}`);
    expect(foxfires(play(s, 'guard').events)).toHaveLength(combo.shots + 2);
  });

  it('상태 줄이 다음에 이을 종류를 알려 줌', () => {
    expect(describeGauge(rika({}))).toEqual({ name: '연계', value: 0 });
    expect(describeGauge(rika({ gauge: 1 }))?.extra).toBe('여우불 +1');
    expect(describeGauge(rika({ chain: { length: 1, attack: false } }))).toEqual({
      name: '연계',
      value: 1,
      extra: '다음은 공격',
    });
  });

  it('카드의 여우불은 이번 턴에 낸 카드 수만큼 더 쏠 수 있음', () => {
    const s = rika({ cardsPlayedThisTurn: 3 });
    expect(eventsOf(run(s, [{ op: 'foxfire', count: 1, perCard: true }]), 'damage')).toHaveLength(
      4,
    );
  });

  it('연계 여우불은 카드 예상 피해에 들어가지 않음', () => {
    const combo = part('renamon', 'rookie', 'combo');
    const s = rika({ hand: ['strike'], chain: { length: combo.every - 1, attack: false } });
    expect(previewAttack(s, handUid(s, 'strike'))[0]?.damage).toBe(6);
  });
});

describe('요새 (02 18.4)', () => {
  it('턴이 지나도 실드 일부가 남음 (내림). 곽소룡의 특성 실드는 따로', () => {
    const keep = part('terriermon', 'rookie', 'shieldKeepPct');
    const s = endTurn(makeBattle({ tamerId: 'henry', shield: 11 })).state;
    expect(battleOf(s).shield).toBe(Math.floor((11 * keep) / 100));
    expect(battleOf(endTurn(makeBattle({ shield: 11 })).state).shield).toBe(0);
  });

  it('실드 비례 횟수는 최대를 넘지 않음', () => {
    const effect: Effect = {
      op: 'damage',
      amount: 1,
      target: 'enemy',
      hits: 2,
      hitsPer: { source: 'shield', every: 5, max: 3 },
    };
    const hits = (shield: number) =>
      eventsOf(run(makeBattle({ tamerId: 'henry', shield }), [effect]), 'damage').length;
    expect([hits(0), hits(4), hits(10), hits(99)]).toEqual([2, 2, 4, 5]);
  });
});

describe('약점 사냥 (02 18.5)', () => {
  it('약화나 취약에 걸린 적에게만 피해가 더해짐', () => {
    const { damage } = part('impmon', 'rookie', 'prey');
    const { power } = getForm('impmon', 'rookie');
    const hit = (weak: number) =>
      playerHitDamage(
        makeBattle({
          tamerId: 'ai_mako',
          enemyOverrides: [{ statuses: { strength: 0, weak, vulnerable: 0 } }],
        }),
        6,
        0,
      ).damage;
    expect(hit(0)).toBe(6 + power);
    expect(hit(1)).toBe(6 + power + damage);
  });

  it('베르몬은 적을 쓰러뜨리면 힘을 얻음', () => {
    const { killStrength } = part('impmon', 'mega', 'prey');
    const s = makeBattle({
      tamerId: 'ai_mako',
      stage: 'mega',
      enemies: ['test_dummy', 'test_dummy'],
      enemyOverrides: [{ hp: 1 }],
      hand: ['strike'],
    });
    expect(battleOf(play(s, 'strike', 0).state).statuses.strength).toBe(killStrength);
  });

  it('약점 조건 효과와 약점 추가 피해', () => {
    const weak = [{ statuses: { strength: 0, weak: 1, vulnerable: 0 } }];
    const effects: Effect[] = [
      {
        op: 'ifTargetWeakened',
        then: [{ op: 'shield', amount: 9 }],
        else: [{ op: 'shield', amount: 1 }],
      },
      { op: 'damage', amount: 5, target: 'enemy', vsWeakened: 3 },
    ];
    const plain = makeBattle();
    run(plain, effects);
    expect([battleOf(plain).shield, enemyHp(plain)]).toEqual([1, 95]);
    const prey = makeBattle({ enemyOverrides: weak });
    run(prey, effects);
    expect([battleOf(prey).shield, enemyHp(prey)]).toEqual([9, 92]);
  });
});

describe('한계 돌파 (02 18.6)', () => {
  it('당겨쓴 만큼 피해가 늘고, 다음 턴까지 이어짐. 메모리는 가득 참', () => {
    const { damage } = part('monodramon', 'rookie', 'debt');
    const { power } = getForm('monodramon', 'rookie');
    const s = makeBattle({ tamerId: 'ryo', memory: -2 });
    expect(playerHitDamage(s, 6, 0).damage).toBe(6 + power + 2 * damage);
    const next = endTurn(s).state;
    expect(battleOf(next).memory).toBe(next.run!.maxMemory);
    expect(playerHitDamage(next, 6, 0).damage).toBe(6 + power + 2 * damage);
    // 빚을 새로 지지 않고 턴을 끝내면 사라짐
    const later = endTurn(next).state;
    expect(describeGauge(later)?.value).toBe(0);
  });

  it('대가는 다른 테이머와 같은 적의 가속', () => {
    for (const tamerId of ['ryo', 'takato'] as const) {
      const { events } = endTurn(makeBattle({ tamerId, memory: -2 }));
      expect(eventsOf(events, 'accelChanged')[0]?.accel, tamerId).toBe(2);
    }
  });

  it('ifDebt는 지금 메모리가 0보다 작을 때만', () => {
    const effect: Effect = { op: 'ifDebt', then: [{ op: 'shield', amount: 5 }] };
    const zero = makeBattle({ tamerId: 'ryo', memory: 0, gauge: 2 });
    run(zero, [effect]);
    expect(battleOf(zero).shield).toBe(0);
    const minus = makeBattle({ tamerId: 'ryo', memory: -1 });
    run(minus, [effect]);
    expect(battleOf(minus).shield).toBe(5);
  });
});

describe('수호와 단련 (02 18.7)', () => {
  const jeri = (shield: number, stage: Stage = 'rookie') =>
    endTurn(makeBattle({ tamerId: 'jeri', enemies: ['test_attacker'], shield, stage })).state;

  it('적의 공격을 실드로 모두 막으면 힘, 조금이라도 맞으면 없음', () => {
    const { strength } = part('liollmon', 'rookie', 'guard');
    expect(battleOf(jeri(30)).statuses.strength).toBe(strength);
    expect(battleOf(jeri(1)).statuses.strength).toBe(0);
  });

  it('공격이 없던 턴에는 힘을 얻지 않음', () => {
    const s = endTurn(makeBattle({ tamerId: 'jeri', shield: 30 })).state;
    expect(battleOf(s).statuses.strength).toBe(0);
  });

  it('레오몬부터 턴 시작에 실드', () => {
    const { turnShield } = part('liollmon', 'champion', 'guard');
    expect(battleOf(jeri(30, 'champion')).shield).toBe(turnShield);
  });
});

describe('설명과 옛 저장', () => {
  it('모든 패시브에 설명이 있음', () => {
    for (const form of getForms()) {
      const text = describePassive(form.passive!);
      expect(text.length, form.id).toBeGreaterThan(5);
      expect(text).not.toContain('undefined');
    }
  });

  it('손패용 짧은 설명은 비례 글만 빼고 지금 값을 보임', () => {
    const state = makeBattle({ gauge: 3 });
    const full = describeCard('exhaust_flame', false, { state });
    const brief = describeCard('exhaust_flame', false, { state, brief: true });
    expect(full).toContain('열기 1마다');
    expect(brief).not.toContain('마다');
    expect(brief.split('.')[0]).toBe(full.split(' (')[0]);
  });

  it('게이지가 없는 옛 저장도 이어서 할 수 있음', () => {
    const s = makeBattle({ hand: ['strike'] });
    expect('gauge' in battleOf(s)).toBe(false);
    expect(describeGauge(s)?.value).toBe(0);
    expect(() => endTurn(play(s, 'strike', 0).state)).not.toThrow();
  });
});
