import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyAction, getLegalActions } from '../../src/core/engine';
import { baseEvolveCost, evolveCost } from '../../src/core/battle/evolve';
import { previewEvolveCost } from '../../src/core/describe';
import { constants, getRampageForm, overrideRegistry } from '../../src/data/index';
import { fullUnlocks } from '../../src/core/meta';
import { createInitialState } from '../../src/core/state';
import { act, battleOf, eventsOf, makeBattle, play } from '../helpers/battle';
import { baseFixtures } from '../helpers/fixtures';

let restore: () => void;
beforeEach(() => {
  restore = overrideRegistry(baseFixtures);
});
afterEach(() => restore());

describe('진화 비용 표 (02 3.7)', () => {
  it('열린 최고 단계별 6칸', () => {
    expect(baseEvolveCost('champion', 'champion')).toBe(4);
    expect(baseEvolveCost('champion', 'ultimate')).toBe(3);
    expect(baseEvolveCost('ultimate', 'ultimate')).toBe(4);
    expect(baseEvolveCost('champion', 'mega')).toBe(2);
    expect(baseEvolveCost('ultimate', 'mega')).toBe(3);
    expect(baseEvolveCost('mega', 'mega')).toBe(5);
  });

  it('기다린 턴 할인: 턴마다 1씩 싸지고, 할인으로는 1 아래로 안 감', () => {
    expect(evolveCost(makeBattle({ turn: 1 }))).toBe(4);
    expect(evolveCost(makeBattle({ turn: 2 }))).toBe(3);
    expect(evolveCost(makeBattle({ turn: 4 }))).toBe(1);
    expect(evolveCost(makeBattle({ turn: 9 }))).toBe(1);
    // 열린 최고 단계가 높아 비용이 낮아도 할인으로는 1까지
    expect(evolveCost(makeBattle({ turn: 9, maxStage: 'mega' }))).toBe(1);
  });

  it('최고 단계에 이르면 진화할 수 없다', () => {
    const state = makeBattle({ stage: 'champion', maxStage: 'champion' });
    expect(evolveCost(state)).toBeNull();
    expect(getLegalActions(state)).not.toContainEqual({ type: 'evolve' });
  });

  it('비용을 낼 수 없으면 (memory - cost < -3) 진화할 수 없다', () => {
    const state = makeBattle({ memory: -1 });
    expect(evolveCost(state)).toBe(4);
    expect(previewEvolveCost(state)).toBeNull();
    expect(getLegalActions(state)).not.toContainEqual({ type: 'evolve' });
  });
});

describe('진화 처리 (02 3.7)', () => {
  it('성장기 → 성숙기: 메모리, 임시 HP, 필살기 임시 카드, 표시', () => {
    const state = makeBattle({ memory: 4 });
    const { state: next, events } = act(state, { type: 'evolve' });
    const battle = battleOf(next);
    expect(battle.stage).toBe('champion');
    expect(battle.memory).toBe(0);
    expect(battle.tempHp).toBe(5);
    expect(battle.evolvedThisTurn).toBe(true);
    expect(battle.evolveCount).toBe(1);
    const sig = battle.hand.find((c) => c.defId === 'exhaust_flame');
    expect(sig?.temp).toBe(true);
    expect(eventsOf(events, 'evolved')[0]).toEqual({
      type: 'evolved',
      from: 'rookie',
      to: 'champion',
      cost: 4,
      tempHpGained: 5,
      formId: 'growlmon',
    });
  });

  it('성장기에서 궁극체까지 한 단계씩 진화 (메가로그라우몬·듀크몬)', () => {
    const state = makeBattle({ maxStage: 'mega', memory: 7 });
    // 비용: 성숙기 2, 완전체 3, 궁극체 5 → 7 - 2 - 3 = 2, 2 - 5 = -3 (가능)
    const s1 = act(state, { type: 'evolve' }).state;
    expect(battleOf(s1).stage).toBe('champion');
    expect(battleOf(s1).memory).toBe(5);
    const s2 = act(s1, { type: 'evolve' }).state;
    expect(battleOf(s2).stage).toBe('ultimate');
    expect(battleOf(s2).memory).toBe(2);
    const s3 = act(s2, { type: 'evolve' }).state;
    expect(battleOf(s3).stage).toBe('mega');
    expect(battleOf(s3).memory).toBe(-3);
    expect(battleOf(s3).tempHp).toBe(5 + 12 + 18);
    expect(
      battleOf(s3)
        .hand.map((c) => c.defId)
        .sort(),
    ).toEqual(['atomic_blaster', 'exhaust_flame', 'royal_saber'].sort());
    expect(battleOf(s3).evolveCount).toBe(3);
    expect(getLegalActions(s3)).not.toContainEqual({ type: 'evolve' });
  });

  it('형태 공격력은 지금 형태의 값 (쌓이지 않음)', () => {
    const state = makeBattle({ maxStage: 'mega', memory: 3, hand: ['strike'] });
    let s = act(state, { type: 'evolve' }).state;
    s = act(s, { type: 'evolve' }).state;
    // 완전체 power 1, 진화로 얻은 열기 2: 타격 6 + 1 + 2 = 9 (속성 none 상대)
    const after = play(s, 'strike', 0).state;
    expect(battleOf(after).enemies[0]?.hp).toBe(91);
  });

  it('손패가 가득이면 필살기는 버림 더미로', () => {
    const state = makeBattle({ hand: Array.from({ length: 10 }, () => 'strike') });
    const next = act(state, { type: 'evolve' }).state;
    expect(battleOf(next).hand).toHaveLength(10);
    expect(battleOf(next).discardPile.map((c) => c.defId)).toEqual(['exhaust_flame']);
  });

  it('freeEvolve면 비용 0이고 진화 뒤 꺼진다', () => {
    const state = makeBattle({ hand: ['blue_card'], memory: 0 });
    const s1 = play(state, 'blue_card').state;
    expect(previewEvolveCost(s1)).toBe(0);
    const s2 = act(s1, { type: 'evolve' }).state;
    expect(battleOf(s2).memory).toBe(0);
    expect(battleOf(s2).freeEvolve).toBe(false);
  });

  it('전투가 끝나면 단계·임시 HP·필살기가 모두 사라지고 HP만 남음', () => {
    const state = makeBattle({
      hand: ['strike'],
      hp: 40,
      deck: ['strike'],
      enemyOverrides: [{ hp: 1 }],
    });
    const evolved = act(state, { type: 'evolve' }).state;
    const won = play(evolved, 'strike', 0).state;
    expect(won.battle).toBeNull();
    expect(won.run?.hp).toBe(40);
    expect(won.run?.deck.map((c) => c.defId)).toEqual(['strike']);
  });

  it('임시 HP는 실드 다음, HP보다 먼저 깎인다', () => {
    const state = makeBattle({
      enemies: ['test_attacker'],
      hp: 50,
      memory: 4,
      drawPile: Array.from({ length: 10 }, () => 'guard'),
    });
    const evolved = act(state, { type: 'evolve' }).state;
    const next = act(evolved, { type: 'endTurn' }).state;
    // 공격 10, 임시 HP 5 → HP 5 감소
    expect(battleOf(next).tempHp).toBe(0);
    expect(next.run?.hp).toBe(45);
  });
});

describe('매트릭스 에볼루션 (02 13.1)', () => {
  const DRAW = Array.from({ length: 20 }, () => 'guard');

  it('궁극체가 되면 다음 턴부터 뽑는 장수 +2, 메모리 +1', () => {
    const state = makeBattle({
      maxStage: 'mega',
      stage: 'ultimate',
      memory: 4,
      maxMemory: 5,
      drawPile: DRAW,
    });
    const evolved = act(state, { type: 'evolve' }).state;
    expect(battleOf(evolved).stage).toBe('mega');
    const next = act(evolved, { type: 'endTurn' }).state;
    expect(battleOf(next).hand.filter((c) => c.defId === 'guard')).toHaveLength(5 + 2);
    expect(battleOf(next).memory).toBe(5 + 1);
  });

  it('완전체까지는 그대로', () => {
    const state = makeBattle({
      maxStage: 'mega',
      stage: 'champion',
      memory: 5,
      maxMemory: 5,
      drawPile: DRAW,
    });
    const evolved = act(state, { type: 'evolve' }).state;
    const next = act(evolved, { type: 'endTurn' }).state;
    expect(battleOf(next).hand.filter((c) => c.defId === 'guard')).toHaveLength(5);
    expect(battleOf(next).memory).toBe(5);
  });

  it('매트릭스 중에는 동료 효과가 꺼짐', () => {
    const state = makeBattle({
      maxStage: 'mega',
      stage: 'mega',
      companions: ['kenta', 'calumon'],
      drawPile: DRAW,
    });
    const { state: next, events } = act(state, { type: 'endTurn' });
    expect(events.some((e) => e.type === 'companionTriggered')).toBe(false);
    expect(battleOf(next).shield).toBe(0);
  });
});

describe('폭주 진화 (02 13.2)', () => {
  const DRAW = Array.from({ length: 20 }, () => 'guard');
  const lowHp = (opts = {}) =>
    makeBattle({ stage: 'champion', hp: 25, maxHp: 100, drawPile: DRAW, ...opts });

  it('오유민, 성숙기·완전체, HP 25% 이하일 때만 고를 수 있음', () => {
    expect(getLegalActions(lowHp())).toContainEqual({ type: 'rampage' });
    expect(getLegalActions(lowHp({ hp: 26 }))).not.toContainEqual({ type: 'rampage' });
    expect(getLegalActions(lowHp({ stage: 'rookie' }))).not.toContainEqual({ type: 'rampage' });
    expect(getLegalActions(lowHp({ stage: 'mega' }))).not.toContainEqual({ type: 'rampage' });
  });

  it('메기드라몬: 비용 0, 임시 HP, 필살기, 궁극체로 셈, 매트릭스는 아님', () => {
    const state = lowHp({ memory: 0 });
    const { state: next, events } = act(state, { type: 'rampage' });
    const battle = battleOf(next);
    expect(battle.memory).toBe(0);
    expect(battle.stage).toBe('mega');
    expect(battle.rampage).toBe(true);
    expect(battle.tempHp).toBe(MEGIDRAMON.tempHp);
    expect(battle.hand.some((c) => c.defId === 'megido_flame')).toBe(true);
    expect(eventsOf(events, 'evolved')[0]?.formId).toBe('megidramon');
    expect(getLegalActions(next)).not.toContainEqual({ type: 'rampage' });
    expect(getLegalActions(next)).not.toContainEqual({ type: 'evolve' });
    // 형태 공격력
    const strikeState = lowHp({ hand: ['strike'] });
    const raged = act(strikeState, { type: 'rampage' }).state;
    const hit = play(raged, 'strike', 0).state;
    expect(battleOf(hit).enemies[0]?.hp).toBe(100 - (6 + MEGIDRAMON.power));
  });

  it('다음 턴부터 턴 시작마다 HP RAMPAGE_HP_LOSS만큼 잃음 (실드·임시 HP 무시)', () => {
    const raged = act(lowHp(), { type: 'rampage' }).state;
    const next = act(raged, { type: 'endTurn' }).state;
    expect(next.run?.hp).toBe(25 - constants.RAMPAGE_HP_LOSS);
  });

  it('이기면 폭주의 흔적이 덱에', () => {
    const state = lowHp({ hand: ['strike'], deck: ['strike'], enemyOverrides: [{ hp: 1 }] });
    const raged = act(state, { type: 'rampage' }).state;
    const won = play(raged, 'strike', 0).state;
    expect(won.run?.deck.map((c) => c.defId)).toEqual(['strike', 'rampage_scar']);
  });

  it('다른 테이머는 폭주 진화가 없음', () => {
    const state = lowHp();
    if (state.run) state.run.tamerId = 'rika';
    expect(getLegalActions(state)).not.toContainEqual({ type: 'rampage' });
  });
});

const MEGIDRAMON = (() => {
  const form = getRampageForm('guilmon');
  if (!form) throw new Error('메기드라몬 없음');
  return form;
})();

describe('다영·진 (02 13.3)', () => {
  const DRAW = Array.from({ length: 30 }, () => 'guard');
  const aiMako = (opts = {}) => {
    const state = makeBattle({
      maxStage: 'mega',
      drawPile: DRAW,
      chips: ['trait_two_tamers'],
      ...opts,
    });
    if (state.run) state.run.tamerId = 'ai_mako';
    return state;
  };

  it('건너뛴 단계 수만큼 SKIP_EVOLVE_COST가 붙음 (값을 바꿔 확인)', () => {
    const before = constants.SKIP_EVOLVE_COST;
    constants.SKIP_EVOLVE_COST = 1;
    try {
      expect(previewEvolveCost(aiMako({ memory: 4 }))).toBe(
        (constants.EVOLVE_BASE_COST.mega ?? 0) + 2,
      );
    } finally {
      constants.SKIP_EVOLVE_COST = before;
    }
  });

  it('임프몬은 성장기에서 곧바로 베르몬(궁극체)으로, 건너뛴 단계마다 비용 SKIP_EVOLVE_COST', () => {
    const state = aiMako({ memory: 3 });
    const cost = (constants.EVOLVE_BASE_COST.mega ?? 0) + 2 * constants.SKIP_EVOLVE_COST;
    expect(previewEvolveCost(state)).toBe(cost);
    const next = act(state, { type: 'evolve' }).state;
    expect(battleOf(next).stage).toBe('mega');
    expect(battleOf(next).memory).toBe(3 - cost);
    expect(battleOf(next).hand.some((c) => c.defId === 'death_slinger')).toBe(true);
  });

  it('단계를 건너뛰는 진화는 기다린 턴마다 더 싸지고, 1 아래로는 안 감', () => {
    const base = constants.EVOLVE_BASE_COST.mega ?? 0;
    const perTurn = constants.EVOLVE_WAIT_DISCOUNT + constants.SKIP_EVOLVE_WAIT_BONUS;
    expect(previewEvolveCost(aiMako({ turn: 2 }))).toBe(Math.max(1, base - perTurn));
    expect(previewEvolveCost(aiMako({ turn: 9 }))).toBe(1);
  });

  it('단계를 하나씩 밟는 진화에는 건너뛴 진화의 할인이 없음', () => {
    const state = makeBattle({ stage: 'ultimate', maxStage: 'mega', turn: 2 });
    expect(previewEvolveCost(state)).toBe(
      (constants.EVOLVE_BASE_COST.mega ?? 0) - constants.EVOLVE_WAIT_DISCOUNT,
    );
  });

  it('두 사람의 카드: 턴 시작에 두 묶음, 고르기 전에는 고르기만', () => {
    const state = aiMako({ hand: ['strike'] });
    const { state: next, events } = act(state, { type: 'endTurn' });
    const battle = battleOf(next);
    expect(battle.handChoice).toHaveLength(2);
    expect(battle.handChoice?.[0]).toHaveLength(5);
    expect(battle.handChoice?.[1]).toHaveLength(5);
    expect(getLegalActions(next)).toEqual([
      { type: 'chooseHandGroup', index: 0 },
      { type: 'chooseHandGroup', index: 1 },
    ]);
    expect(eventsOf(events, 'handGroupsDrawn')).toHaveLength(1);

    const chosen = act(next, { type: 'chooseHandGroup', index: 1 }).state;
    const b2 = battleOf(chosen);
    expect(b2.handChoice).toBeNull();
    expect(b2.hand.map((c) => c.uid).sort()).toEqual(
      battle.handChoice?.[1]?.map((c) => c.uid).sort(),
    );
    for (const c of battle.handChoice?.[0] ?? [])
      expect(b2.discardPile.some((d) => d.uid === c.uid)).toBe(true);
  });

  it('턴 시작 칩은 고른 뒤에 발동', () => {
    const state = aiMako({ chips: ['trait_two_tamers', 'cube_shield'] });
    const restore = overrideRegistry({
      chips: [
        {
          id: 'test_ts',
          name: '시험',
          trigger: 'onTurnStart',
          effects: [{ op: 'shield', amount: 1 }],
        },
      ],
    });
    try {
      if (state.run) state.run.chips.push('test_ts');
      const next = act(state, { type: 'endTurn' }).state;
      expect(battleOf(next).shield).toBe(0);
      const chosen = act(next, { type: 'chooseHandGroup', index: 0 }).state;
      expect(battleOf(chosen).shield).toBe(1);
    } finally {
      restore();
    }
  });

  it('형태 특성은 고르지 않음 (처음부터 궁극체까지 열림)', () => {
    const s0 = applyAction(createInitialState(1, fullUnlocks()), {
      type: 'startRun',
      tamerId: 'ai_mako',
    }).state;
    const s1 = applyAction(s0, { type: 'chooseStartChip', index: 0 }).state;
    expect(s1.run?.maxStage).toBe('mega');
    expect(s1.run?.chips).toContain('trait_two_tamers');
  });
});

describe('이재익 (02 15.2)', () => {
  const ryo = (opts = {}) => {
    const state = makeBattle({
      maxStage: 'mega',
      drawPile: Array.from({ length: 30 }, () => 'guard'),
      chips: ['trait_legendary_tamer'],
      ...opts,
    });
    if (state.run) state.run.tamerId = 'ryo';
    return state;
  };

  it('단계를 하나씩 밟고, 1턴 비용은 성숙기 2 · 완전체 3 · 궁극체 5', () => {
    expect(previewEvolveCost(ryo({ stage: 'rookie' }))).toBe(2);
    expect(previewEvolveCost(ryo({ stage: 'champion' }))).toBe(3);
    expect(previewEvolveCost(ryo({ stage: 'ultimate' }))).toBe(5);
    expect(previewEvolveCost(ryo({ stage: 'mega' }))).toBeNull();
  });

  it('성장기부터 궁극체까지 차례로 진화하고 형태마다 필살기', () => {
    let state = ryo({ memory: 10 });
    const seen: string[] = [];
    for (const stage of ['champion', 'ultimate', 'mega'] as const) {
      const { state: next, events } = act(state, { type: 'evolve' });
      expect(battleOf(next).stage).toBe(stage);
      seen.push(...eventsOf(events, 'evolved').map((e) => e.formId));
      state = next;
    }
    expect(seen).toEqual(['strikedramon', 'cyberdramon', 'justimon']);
    const hand = battleOf(state).hand.map((c) => c.defId);
    for (const id of ['strike_fang', 'desolation_claw', 'justice_kick']) expect(hand).toContain(id);
  });

  it('전설의 테이머: 진화할 때마다 카드 1장 뽑기', () => {
    const state = ryo({ memory: 10 });
    const before = battleOf(state).drawPile.length;
    const s1 = act(state, { type: 'evolve' }).state;
    expect(battleOf(s1).drawPile).toHaveLength(before - 1);
    expect(battleOf(s1).hand.filter((c) => c.defId === 'guard')).toHaveLength(1);
    const s2 = act(s1, { type: 'evolve' }).state;
    expect(battleOf(s2).drawPile).toHaveLength(before - 2);
    // 특성 칩이 없으면 뽑지 않음
    const plain = ryo({ memory: 10, chips: [] });
    const p1 = act(plain, { type: 'evolve' }).state;
    expect(battleOf(p1).drawPile).toHaveLength(before);
  });

  it('형태 특성은 고르지 않음 (처음부터 궁극체까지 열림)', () => {
    const s0 = applyAction(createInitialState(1, fullUnlocks()), {
      type: 'startRun',
      tamerId: 'ryo',
    }).state;
    const s1 = applyAction(s0, { type: 'chooseStartChip', index: 0 }).state;
    expect(s1.run?.maxStage).toBe('mega');
    expect(s1.run?.maxHp).toBeGreaterThan(0);
    expect(s1.run?.chips).toContain('trait_legendary_tamer');
  });
});
