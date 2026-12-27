// 꾸미기 (02 20.4): 달성한 업적으로 열리고, 고른 것은 프로필에 적음. 게임 상태와 무관한 순수 함수
import { getCosmetics } from '../data/index';
import type { CosmeticDef, CosmeticKind, Profile } from './types';

/** 열린 꾸미기인지. 없는 id면 false */
export function isCosmeticOpen(profile: Profile, kind: CosmeticKind, id: string): boolean {
  const def = getCosmetics().find((c) => c.kind === kind && c.id === id);
  return !!def && profile.achievements.includes(def.achievementId);
}

/** 꾸미기를 고름. null은 기본으로. 열리지 않았거나 이미 고른 것이면 같은 프로필 */
export function chooseCosmetic(profile: Profile, kind: CosmeticKind, id: string | null): Profile {
  if (profile.cosmetics[kind] === id) return profile;
  if (id !== null && !isCosmeticOpen(profile, kind, id)) return profile;
  return { ...profile, cosmetics: { ...profile.cosmetics, [kind]: id } };
}

/** 고른 꾸미기. 기본이거나 지금은 쓸 수 없는 것이면 null */
export function chosenCosmetic(profile: Profile, kind: CosmeticKind): CosmeticDef | null {
  const id = profile.cosmetics[kind];
  if (id === null || !isCosmeticOpen(profile, kind, id)) return null;
  return getCosmetics().find((c) => c.id === id) ?? null;
}
