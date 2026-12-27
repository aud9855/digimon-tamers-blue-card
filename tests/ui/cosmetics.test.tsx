// 꾸미기의 그림·저장·판과의 관계 (02 20.4)
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createProfile, type Profile } from '../../src/core/index';
import { getCosmetics } from '../../src/data/index';
import { CARD_BACK_LOOKS, CardBack } from '../../src/ui/components/CardBack';
import { parseProfile } from '../../src/ui/save';
import { useGame } from '../../src/ui/store';

describe('꾸미기 화면 (02 20.4)', () => {
  it('데이터의 카드 뒷면마다 서로 다른 그림이 있다', () => {
    const backs = getCosmetics().filter((c) => c.kind === 'cardBack');
    expect(Object.keys(CARD_BACK_LOOKS).sort()).toEqual(backs.map((c) => c.id).sort());
    const drawn = [null, ...backs.map((c) => c.id)].map((id) =>
      renderToStaticMarkup(<CardBack backId={id} />).replace(/data-card-back="[^"]*"/, ''),
    );
    expect(new Set(drawn).size).toBe(backs.length + 1);
  });

  it('고른 것이 저장에 남고, 꾸미기가 없던 프로필은 기본으로 시작한다', () => {
    const p: Profile = {
      ...createProfile(),
      achievements: ['swift_boss'],
      cosmetics: { cardBack: null, title: 'title_swift' },
    };
    expect(parseProfile(JSON.stringify(p)).cosmetics).toEqual(p.cosmetics);
    const old: Partial<Profile> = { ...p };
    delete old.cosmetics;
    expect(parseProfile(JSON.stringify(old)).cosmetics).toEqual(createProfile().cosmetics);
  });

  it('고른 꾸미기는 새 판과 행동 뒤에도 남고 게임 상태에는 들어가지 않는다', () => {
    useGame.setState({ profile: { ...createProfile(), achievements: ['win_takato'] } });
    const game = useGame.getState();
    game.newGame(1);
    const before = JSON.stringify(useGame.getState().state);
    game.chooseCosmetic('cardBack', 'back_takato');
    expect(JSON.stringify(useGame.getState().state)).toBe(before);
    game.dispatch({ type: 'startRun', tamerId: 'takato' });
    game.newGame(2);
    expect(useGame.getState().profile.cosmetics.cardBack).toBe('back_takato');
  });
});
