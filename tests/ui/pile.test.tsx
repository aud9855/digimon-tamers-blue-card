import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CardInstance } from '../../src/core/index';
import { getCard } from '../../src/data/index';
import { PileList } from '../../src/ui/components/PileView';
import { botBattleState } from '../../src/ui/debug';
import { groupPile, pileCards } from '../../src/ui/pile';
import { BattleView } from '../../src/ui/screens/BattleScreen';

/** 시드로 섞기 (테스트용, 결과가 매번 같음) */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const out = items.slice();
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const html = (el: React.ReactElement) => renderToStaticMarkup(el).replaceAll('<!-- -->', '');

describe('덱·카드 더미 보기', () => {
  it('뽑을 더미의 표시 순서는 배열(뽑을) 순서와 상관없다', () => {
    let checked = 0;
    for (const seed of [1, 2, 3, 7, 10]) {
      for (const steps of [0, 5, 15]) {
        const state = botBattleState(seed, steps);
        const draw = state.battle?.drawPile ?? [];
        if (draw.length < 2) continue;
        const shown = JSON.stringify(groupPile(draw));
        for (const k of [1, 2, 3]) {
          expect(JSON.stringify(groupPile(shuffled(draw, seed * 10 + k)))).toBe(shown);
          expect(
            html(
              <PileList
                state={{ ...state, battle: { ...state.battle!, drawPile: shuffled(draw, k) } }}
                kind="draw"
              />,
            ),
          ).toBe(html(<PileList state={state} kind="draw" />));
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('종류별로 묶고 같은 카드는 ×N으로 세며, 장수를 잃지 않는다', () => {
    const state = botBattleState(1, 0);
    const deck = pileCards(state, 'deck');
    expect(deck.length).toBeGreaterThan(0);
    const groups = groupPile(deck);
    const total = groups.reduce((sum, g) => sum + g.total, 0);
    expect(total).toBe(deck.length);
    for (const group of groups) {
      for (const entry of group.entries) {
        expect(getCard(entry.defId).type).toBe(group.type);
        const same = deck.filter((c) => c.defId === entry.defId && c.upgraded === entry.upgraded);
        expect(entry.count).toBe(same.length);
      }
    }
    // 같은 카드가 여러 장이면 ×N 표시
    // (시작 덱에는 같은 기본 카드가 여러 장 있음)
    const many = groups.flatMap((g) => g.entries).find((e) => e.count > 1);
    expect(many).toBeDefined();
    expect(html(<PileList state={state} kind="deck" />)).toContain(`×${many!.count}`);
  });

  it('강화한 카드는 따로 센다', () => {
    const base = botBattleState(1, 0).run!.deck[0]!;
    const cards: CardInstance[] = [
      { ...base, uid: 9001, upgraded: false },
      { ...base, uid: 9002, upgraded: true },
      { ...base, uid: 9003, upgraded: false },
    ];
    const entries = groupPile(cards).flatMap((g) => g.entries);
    expect(entries).toEqual([
      { defId: base.defId, upgraded: false, count: 2 },
      { defId: base.defId, upgraded: true, count: 1 },
    ]);
  });

  it('뽑을 더미 창은 순서를 알 수 없다고 적고, 빈 더미는 비어 있다고 적는다', () => {
    const state = botBattleState(1, 0);
    const draw = html(<PileList state={state} kind="draw" />);
    expect(draw).toContain('뽑을 순서는 알 수 없음');
    expect(draw).toContain(`${state.battle!.drawPile.length}장`);
    const exhaust = html(
      <PileList
        state={{ ...state, battle: { ...state.battle!, exhaustPile: [] } }}
        kind="exhaust"
      />,
    );
    expect(exhaust).toContain('비어 있음');
    // 전투 밖에서 전투 더미를 열어도 깨지지 않음
    expect(html(<PileList state={{ ...state, battle: null }} kind="draw" />)).toContain(
      '비어 있음',
    );
  });

  it('전투 화면의 더미 숫자는 누를 수 있는 단추다', () => {
    const state = botBattleState(1, 0);
    const out = html(<BattleView state={state} />);
    expect(out).toContain('data-pile="draw"');
    expect(out).toContain('data-pile="discard"');
  });
});
