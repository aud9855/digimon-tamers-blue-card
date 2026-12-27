// 02 20.4 꾸미기: 업적과 짝, 열림, 고르기
import { describe, expect, it } from 'vitest';
import {
  chooseCosmetic,
  chosenCosmetic,
  createProfile,
  isCosmeticOpen,
  type Profile,
} from '../../src/core/index';
import { getAchievements, getCosmeticOf, getCosmetics } from '../../src/data/index';

const withDone = (...achievements: string[]): Profile => ({ ...createProfile(), achievements });

describe('꾸미기 (02 20.4)', () => {
  it('업적마다 꾸미기가 꼭 하나이고 id와 이름이 겹치지 않는다', () => {
    const all = getCosmetics();
    expect(all.map((c) => c.achievementId).sort()).toEqual(
      getAchievements()
        .map((a) => a.id)
        .sort(),
    );
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
    expect(new Set(all.map((c) => c.name)).size).toBe(all.length);
  });

  it('달성한 업적의 것만 열린다', () => {
    const back = getCosmeticOf('win_takato');
    expect(isCosmeticOpen(createProfile(), 'cardBack', back.id)).toBe(false);
    expect(isCosmeticOpen(withDone('win_takato'), 'cardBack', back.id)).toBe(true);
    // 종류가 다르거나 없는 id
    expect(isCosmeticOpen(withDone('win_takato'), 'title', back.id)).toBe(false);
    expect(isCosmeticOpen(withDone('win_takato'), 'cardBack', '없음')).toBe(false);
  });

  it('고르고 기본으로 되돌린다. 받은 프로필은 바꾸지 않는다', () => {
    const before = withDone('win_takato', 'swift_boss');
    const copy = structuredClone(before);
    const back = getCosmeticOf('win_takato');
    const title = getCosmeticOf('swift_boss');
    const chosen = chooseCosmetic(chooseCosmetic(before, 'cardBack', back.id), 'title', title.id);
    expect(before).toEqual(copy);
    expect(chosenCosmetic(chosen, 'cardBack')).toEqual(back);
    expect(chosenCosmetic(chosen, 'title')).toEqual(title);
    const reset = chooseCosmetic(chosen, 'cardBack', null);
    expect(chosenCosmetic(reset, 'cardBack')).toBeNull();
    expect(chosenCosmetic(reset, 'title')).toEqual(title);
  });

  it('열리지 않은 것은 고를 수 없다', () => {
    const p = withDone('swift_boss');
    expect(chooseCosmetic(p, 'cardBack', getCosmeticOf('win_takato').id)).toBe(p);
    expect(chooseCosmetic(p, 'cardBack', null)).toBe(p);
    // 저장이 이상해서 열리지 않은 것이 적혀 있으면 기본으로 보임
    const odd = { ...p, cosmetics: { cardBack: 'back_takato', title: '없는 것' } };
    expect(chosenCosmetic(odd, 'cardBack')).toBeNull();
    expect(chosenCosmetic(odd, 'title')).toBeNull();
  });
});
