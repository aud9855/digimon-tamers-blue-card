// 적의 다음 행동과 상태 설명 (정보 창·도감)
import { describe, expect, it } from 'vitest';
import {
  describeEnemyMove,
  describeIntent,
  describeIntentDetail,
  describeMatchup,
  describeStatuses,
} from '../../src/core/index';
import type { EnemyState, Statuses } from '../../src/core/types';
import { getEnemies } from '../../src/data/index';
import { act, eventsOf, makeBattle } from '../helpers/battle';

const moves = getEnemies().flatMap((e) => e.moves.map((m) => ({ enemy: e, move: m })));

describe('적 행동 설명', () => {
  it('모든 적의 모든 행동에 내용이 있고, 효과 수만큼 적혀 있다', () => {
    expect(moves.length).toBeGreaterThan(50);
    for (const { enemy, move } of moves) {
      const text = describeEnemyMove(enemy.id, move.id);
      expect(text, `${enemy.id}/${move.id}`).not.toBe('');
      expect(text).not.toContain('undefined');
      expect(text.split(', ').length, `${enemy.id}/${move.id}`).toBe(move.effects.length);
    }
  });

  it('누구에게 무엇을 얼마나 거는지 적는다', () => {
    expect(describeEnemyMove('vajramon', 'war_stance')).toBe('나에게 약화 2, 나에게 취약 2');
    expect(describeEnemyMove('mihiramon', 'crouch')).toBe('실드 12 얻음, 힘 +2');
    expect(describeEnemyMove('harpymon', 'peck')).toBe('피해 2 × 3번');
    expect(describeEnemyMove('d_reaper', 'diffuse')).toBe('버그 데이터 3장을 내 버림 더미에 넣음');
  });
});

describe('다음 행동의 실제 피해', () => {
  const cases: {
    name: string;
    statuses?: Partial<Statuses>;
    memory?: number;
    hazard?: number;
    enemy?: Partial<EnemyState>;
  }[] = [
    { name: '아무것도 없음' },
    { name: '내 취약 1 (턴 끝에 사라짐)', statuses: { vulnerable: 1 } },
    { name: '내 취약 2', statuses: { vulnerable: 2 } },
    { name: '당겨쓴 메모리 2', memory: -2 },
    {
      name: '적의 힘·약화·가속',
      enemy: { statuses: { strength: 3, weak: 1, vulnerable: 0 }, accel: 1 },
    },
    { name: '해저드 10', hazard: 10 },
  ];

  it('모든 공격 행동에서, 적힌 피해가 실제 적 턴의 damage 값과 같다', () => {
    let checked = 0;
    for (const { enemy, move } of moves) {
      const attack = move.effects.find((e) => e.op === 'attack');
      if (!attack || attack.op !== 'attack') continue;
      for (const c of cases) {
        const state = makeBattle({
          enemies: [enemy.id],
          enemyOverrides: [{ intentMoveId: move.id, ...c.enemy }],
          hp: 900,
          maxHp: 900,
          statuses: c.statuses,
          memory: c.memory,
          hazard: c.hazard,
        });
        const before = JSON.stringify(state);
        const { text } = describeIntentDetail(state, 0);
        expect(JSON.stringify(state)).toBe(before); // 받은 상태를 고치지 않음
        const hits = eventsOf(act(state, { type: 'endTurn' }).events, 'damage');
        expect(hits.length).toBe(attack.hits ?? 1);
        const amount = hits[0]!.amount;
        expect(hits.every((h) => h.amount === amount)).toBe(true);
        const label = `${enemy.id}/${move.id}, ${c.name}`;
        expect(text.split(', '), label).toContain(
          hits.length > 1 ? `피해 ${amount} × ${hits.length}번` : `피해 ${amount}`,
        );
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('이번 공격에 내가 쓰러질 상황에서도 피해가 그대로 적힌다', () => {
    const state = makeBattle({ enemies: ['harpymon'], hp: 1 });
    expect(describeIntentDetail(state, 0).text).toMatch(/^피해 \d+ × 3번$/);
  });

  it('앞의 적이 먼저 거는 취약도 뒤의 적 피해에 들어간다', () => {
    const state = makeBattle({
      enemies: ['reaper_searcher', 'reaper_searcher'],
      enemyOverrides: [{ intentMoveId: 'scan' }, { intentMoveId: 'delete_beam' }],
      hp: 900,
      maxHp: 900,
    });
    const detail = describeIntentDetail(state, 1);
    const [hit] = eventsOf(act(state, { type: 'endTurn' }).events, 'damage');
    expect(detail.text).toBe(`피해 ${hit!.amount}`);
    // 머리 위 표시는 지금 상태 기준이라 다름 → 그 값을 함께 알려 줌
    expect(detail.badgeDamage).toBe(describeIntent(state, 1).damage);
    expect(detail.badgeDamage).toBeLessThan(hit!.amount);
  });

  it('표시와 같으면 badgeDamage가 없고, 반응 여부를 알려 준다', () => {
    const plain = describeIntentDetail(makeBattle({ enemies: ['goblimon'] }), 0);
    expect(plain.badgeDamage).toBeUndefined();
    expect(plain.reaction).toBe(false);
    const reacting = makeBattle({
      enemies: ['musyamon'],
      enemyOverrides: [{ intentMoveId: 'one_strike', reacting: true }],
    });
    expect(describeIntentDetail(reacting, 0).reaction).toBe(true);
  });
});

describe('상태와 상성 설명', () => {
  it('걸린 것만, 가속은 적에게만', () => {
    expect(describeStatuses({ strength: 0, weak: 0, vulnerable: 0 }, 'player')).toEqual([]);
    const views = describeStatuses({ strength: 2, weak: 1, vulnerable: 0 }, 'enemy', 2);
    expect(views.map((v) => [v.id, v.amount])).toEqual([
      ['strength', 2],
      ['weak', 1],
      ['accel', 2],
    ]);
    expect(views[1]!.text).toContain('×0.75');
    expect(views[2]!.text).toContain('+70%');
  });

  it('상성 배율: 길몬(바이러스)과 데이터·백신·없음', () => {
    const matchup = (id: string) => describeMatchup(makeBattle({ enemies: [id] }), 0);
    expect(matchup('allomon')).toEqual({ deal: 1.5, take: 0.75 });
    expect(matchup('harpymon')).toEqual({ deal: 0.75, take: 1.5 });
    expect(matchup('mihiramon')).toEqual({ deal: 1, take: 1 });
  });
});
