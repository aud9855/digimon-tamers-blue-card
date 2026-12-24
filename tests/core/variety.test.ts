// 확장 4차: 기세와 보스 칩 (02 17.1, 17.2)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startBattle } from '../../src/core/battle/start';
import { gainChip, isRandomChip } from '../../src/core/chips';
import { describeAffix } from '../../src/core/describe';
import { getLegalActions } from '../../src/core/engine';
import type { AffixDef, GameState } from '../../src/core/types';
import { getAffixes, getChip, getChips, overrideRegistry } from '../../src/data/index';
import { act, battleOf, eventsOf, makeBattle } from '../helpers/battle';
import { baseFixtures } from '../helpers/fixtures';

const testAffixes: AffixDef[] = [
  { id: 'test_fury', name: '시험 분노', strength: [1, 3] },
  { id: 'test_giant', name: '시험 거대', maxHpPct: [20] },
  { id: 'test_wall', name: '시험 철벽', afterMoveShield: [5] },
  { id: 'test_regen', name: '시험 재생', afterMoveHeal: [4] },
  { id: 'test_hex', name: '시험 저주', addCards: { cardId: 'bug_data', count: [2] } },
  { id: 'test_weak', name: '시험 위압', playerStatus: { status: 'weak', amount: [2] } },
];

let restore: () => void;
beforeEach(() => {
  restore = overrideRegistry({ ...baseFixtures, affixes: testAffixes });
});
afterEach(() => restore());

function battleWith(affixId: string, act = 1, encounter = 'test_dummy_one'): GameState {
  const state = makeBattle({ deck: Array.from({ length: 10 }, () => 'guard'), act });
  state.battle = null;
  state.phase = 'map';
  startBattle(state, [], encounter, 'elite', affixId);
  return state;
}

describe('기세 (02 17.1)', () => {
  it('분노: 전투 시작에 힘. 수치는 막마다', () => {
    expect(battleOf(battleWith('test_fury', 1)).enemies[0]?.statuses.strength).toBe(1);
    expect(battleOf(battleWith('test_fury', 2)).enemies[0]?.statuses.strength).toBe(3);
    // 막이 목록보다 크면 마지막 값
    expect(battleOf(battleWith('test_fury', 3)).enemies[0]?.statuses.strength).toBe(3);
  });

  it('조우의 모든 적에게 붙음', () => {
    const enemies = battleOf(battleWith('test_fury', 1, 'test_dummy_two')).enemies;
    expect(enemies.map((e) => e.statuses.strength)).toEqual([1, 1]);
    expect(enemies.map((e) => e.affixId)).toEqual(['test_fury', 'test_fury']);
  });

  it('거대: 최대 HP와 지금 HP +20% (내림)', () => {
    const enemy = battleOf(battleWith('test_giant')).enemies[0];
    expect(enemy?.maxHp).toBe(120);
    expect(enemy?.hp).toBe(120);
  });

  it('철벽·재생: 자기 행동을 마친 뒤', () => {
    const wall = battleWith('test_wall');
    const afterWall = act(wall, { type: 'endTurn' }).state;
    expect(battleOf(afterWall).enemies[0]?.shield).toBe(5);

    const regen = battleWith('test_regen');
    const hurt = battleOf(regen).enemies[0];
    if (!hurt) throw new Error('적 없음');
    hurt.hp = 90;
    const { state, events } = act(regen, { type: 'endTurn' });
    expect(battleOf(state).enemies[0]?.hp).toBe(94);
    expect(eventsOf(events, 'enemyHealed')).toEqual([
      { type: 'enemyHealed', enemyIndex: 0, amount: 4 },
    ]);
  });

  it('재생은 최대 HP를 넘지 않음', () => {
    const { state } = act(battleWith('test_regen'), { type: 'endTurn' });
    expect(battleOf(state).enemies[0]?.hp).toBe(100);
  });

  it('저주: 뽑을 더미에 임시 카드, 위압: 플레이어 약화', () => {
    const hex = battleOf(battleWith('test_hex'));
    const all = [...hex.drawPile, ...hex.hand];
    expect(all.filter((c) => c.defId === 'bug_data')).toHaveLength(2);
    expect(all.filter((c) => c.defId === 'bug_data').every((c) => c.temp)).toBe(true);
    expect(battleOf(battleWith('test_weak')).statuses.weak).toBe(2);
  });

  it('기세 설명 글', () => {
    expect(describeAffix('test_fury', 2)).toBe('전투 시작에 힘 +3.');
    expect(describeAffix('test_regen', 1)).toBe('행동한 뒤 HP 4 회복.');
  });
});

describe('기세 데이터', () => {
  it('실제 기세 6개, 수치는 막 3개까지', () => {
    restore();
    expect(getAffixes()).toHaveLength(6);
    for (const affix of getAffixes()) expect(describeAffix(affix.id, 1)).not.toBe('');
    restore = overrideRegistry({});
  });
});

describe('보스 칩 (02 17.2)', () => {
  it('보상·상점·보물·이벤트 칩 후보에 나오지 않음', () => {
    const boss = getChips().filter((c) => c.boss);
    expect(boss).toHaveLength(8);
    for (const chip of boss) expect(isRandomChip(chip)).toBe(false);
  });

  it('가진 보스 칩은 후보에서 빠지고, 후보가 없으면 그 단계를 넘김', () => {
    const state = makeBattle();
    state.battle = null;
    state.phase = 'actClear';
    state.pending = { kind: 'actClear', traitStage: null, bossChipIds: null };
    expect(getLegalActions(state)).toEqual([{ type: 'proceed' }]);
    // 옛 저장(bossChipIds 없음)도 그대로 다음 막으로
    state.pending = { kind: 'actClear', traitStage: null };
    expect(getLegalActions(state)).toEqual([{ type: 'proceed' }]);
  });

  it('오버클럭의 대가: 최대 HP -10, HP는 1 아래로 안 내려감', () => {
    expect(getChip('overclock').modifiers?.maxHpBonus).toBe(-10);
    const state = makeBattle({ hp: 5, maxHp: 80 });
    gainChip(state, [], 'overclock');
    expect(state.run?.maxHp).toBe(70);
    expect(state.run?.hp).toBe(1);
  });
});
