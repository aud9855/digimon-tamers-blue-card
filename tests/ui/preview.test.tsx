// 예상 피해와 받을 피해가 화면에 보이는 모습
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { previewAttack, previewIncoming, type GameState } from '../../src/core/index';
import { BattleView } from '../../src/ui/screens/BattleScreen';
import { battleOf, handUid, makeBattle } from '../helpers/battle';

function draw(state: GameState, card?: string): string {
  const uid = card === undefined ? null : handUid(state, card);
  return renderToStaticMarkup(
    <BattleView
      state={state}
      selectedUid={uid}
      attackPreviews={uid === null ? [] : previewAttack(state, uid)}
      incoming={previewIncoming(state)}
    />,
  ).replaceAll('<!-- -->', '');
}
const count = (html: string, testId: string) => html.split(`data-testid="${testId}"`).length - 1;

describe('예상 피해 표시', () => {
  const hand = ['strike', 'guard'];

  it('공격 카드를 고르면 살아 있는 적마다 피해와 유리·불리가 보이고, 고르지 않으면 없다', () => {
    const state = makeBattle({ enemies: ['harpymon', 'allomon'], hand });
    const [harpy, allo] = previewAttack(state, handUid(state, 'strike'));
    const html = draw(state, 'strike');
    expect(count(html, 'attack-preview')).toBe(2);
    expect(html).toContain(`예상 ${harpy!.damage}`);
    expect(html).toContain(`예상 ${allo!.damage}`);
    expect(html).toContain('>불리<');
    expect(html).toContain('>유리<');
    expect(count(draw(state), 'attack-preview')).toBe(0);
    expect(count(draw(state, 'guard'), 'attack-preview')).toBe(0);
  });

  it('쓰러뜨릴 수 있으면 따로, 실드에 막히면 깎일 HP도 적는다', () => {
    const state = makeBattle({
      enemies: ['allomon', 'allomon'],
      enemyOverrides: [{ hp: 1 }, { shield: 999 }],
      hand,
    });
    const html = draw(state, 'strike');
    expect(html.split('>쓰러뜨림<').length - 1).toBe(1);
    expect(html).toContain('HP −0');
  });

  it('무작위 대상은 한 번의 피해와 횟수로 적는다', () => {
    const state = makeBattle({ enemies: ['allomon', 'allomon'], hand: ['diamond_storm'] });
    const [p] = previewAttack(state, handUid(state, 'diamond_storm'));
    const html = draw(state, 'diamond_storm');
    expect(html).toContain('>무작위<');
    expect(html).toContain(`>${p!.damage}×${p!.randomHits} <`);
    // 몇 번 맞을지 모르므로 실드가 있어도 깎일 HP는 적지 않음
    battleOf(state).enemies.forEach((e) => (e.shield = 99));
    expect(draw(state, 'diamond_storm')).not.toContain('HP −');
  });
});

describe('받을 피해 표시', () => {
  it('깎일 HP, 모두 막음, 위험, 공격 없음', () => {
    const base = { enemies: ['harpymon'] };
    const open = makeBattle(base);
    expect(draw(open)).toMatch(
      new RegExp(`받을 피해</span><b[^>]*>${previewIncoming(open)!.hpLost}</b>`),
    );
    expect(draw(makeBattle({ ...base, shield: 99 }))).toContain('모두 막음');
    expect(draw(makeBattle({ ...base, hp: 1 }))).toContain('위험!');
    const calm = makeBattle({
      enemies: ['mihiramon'],
      enemyOverrides: [{ intentMoveId: 'crouch' }],
    });
    expect(count(draw(calm), 'incoming')).toBe(0);
  });
});
