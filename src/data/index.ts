// 데이터를 찾는 길은 이 파일 하나입니다 (03 6절). core는 다른 data 파일을 직접 import하지 않습니다.
import type {
  AchievementDef,
  CosmeticDef,
  AffixDef,
  CardDef,
  ChipDef,
  EncounterDef,
  EnemyDef,
  EventDef,
  FormDef,
  GoalDef,
  MutationDef,
  Stage,
  TamerDef,
  TamerId,
} from '../core/types';
import { achievements } from './achievements';
import { cosmetics } from './cosmetics';
import { acts, type ActDef } from './acts';
import { affixes } from './affixes';
import { cards } from './cards';
import { aiMakoCards } from './cards-ai-mako';
import { henryCards } from './cards-henry';
import { rikaCards } from './cards-rika';
import { jeriCards } from './cards-jeri';
import { ryoCards } from './cards-ryo';
import { chips } from './chips';
import { constants, type Constants } from './constants';
import { encounters } from './encounters';
import { enemies } from './enemies';
import { endings } from './endings';
import { events } from './events';
import { forms } from './forms';
import { goals } from './goals';
import { meta, type MetaDef } from './meta';
import { mutations } from './mutations';
import { tamers } from './tamers';

export { constants, meta };
export type { Constants, MetaDef };

interface Registry {
  cards: CardDef[];
  forms: FormDef[];
  enemies: EnemyDef[];
  encounters: EncounterDef[];
  chips: ChipDef[];
  events: EventDef[];
  tamers: TamerDef[];
  mutations: MutationDef[];
  affixes: AffixDef[];
  goals: GoalDef[];
}

const registry: Registry = {
  cards: [...cards, ...rikaCards, ...henryCards, ...aiMakoCards, ...ryoCards, ...jeriCards],
  forms: [...forms],
  enemies: [...enemies],
  encounters: [...encounters],
  chips: [...chips],
  events: [...events],
  tamers: [...tamers],
  mutations: [...mutations],
  affixes: [...affixes],
  goals: [...goals],
};

// 자주 찾는 것은 id로 바로 찾도록 색인을 둡니다. registry가 바뀌면 다시 만듭니다.
let cardIndex = new Map<string, CardDef>();
let enemyIndex = new Map<string, EnemyDef>();
let encounterIndex = new Map<string, EncounterDef>();
let chipIndex = new Map<string, ChipDef>();
let eventIndex = new Map<string, EventDef>();
let tamerIndex = new Map<string, TamerDef>();
let mutationIndex = new Map<string, MutationDef>();
let affixIndex = new Map<string, AffixDef>();

function byId<T extends { id: string }>(list: readonly T[]): Map<string, T> {
  return new Map(list.map((item) => [item.id, item]));
}

function rebuildIndexes(): void {
  cardIndex = byId(registry.cards);
  enemyIndex = byId(registry.enemies);
  encounterIndex = byId(registry.encounters);
  chipIndex = byId(registry.chips);
  eventIndex = byId(registry.events);
  tamerIndex = byId(registry.tamers);
  mutationIndex = byId(registry.mutations);
  affixIndex = byId(registry.affixes);
}
rebuildIndexes();

function must<T>(value: T | undefined, kind: string, id: string): T {
  if (value === undefined) throw new Error(`없는 ${kind} id: ${id}`);
  return value;
}

export function getCard(id: string): CardDef {
  return must(cardIndex.get(id), '카드', id);
}
export function getCards(): readonly CardDef[] {
  return registry.cards;
}

/** 계열(line)과 단계로 형태를 찾습니다. */
export function getForm(line: string, stage: Stage): FormDef {
  return must(
    registry.forms.find((f) => f.line === line && f.stage === stage && !f.rampage),
    '형태',
    `${line}/${stage}`,
  );
}

/** 계열에 그 단계의 (폭주가 아닌) 형태가 있는지 (02 13.3) */
export function hasForm(line: string, stage: Stage): boolean {
  return registry.forms.some((f) => f.line === line && f.stage === stage && !f.rampage);
}

/** 계열의 폭주 형태 (없으면 null, 02 13.2) */
export function getRampageForm(line: string): FormDef | null {
  return registry.forms.find((f) => f.line === line && f.rampage) ?? null;
}

export function getFormById(id: string): FormDef {
  return must(
    registry.forms.find((f) => f.id === id),
    '형태',
    id,
  );
}
export function getForms(): readonly FormDef[] {
  return registry.forms;
}

export function getEnemy(id: string): EnemyDef {
  return must(enemyIndex.get(id), '적', id);
}
export function getEnemies(): readonly EnemyDef[] {
  return registry.enemies;
}

export function getEncounter(id: string): EncounterDef {
  return must(encounterIndex.get(id), '조우', id);
}
export function getEncounters(act: number, tier: EncounterDef['tier']): EncounterDef[] {
  return registry.encounters.filter((e) => e.act === act && e.tier === tier);
}
export function getAllEncounters(): readonly EncounterDef[] {
  return registry.encounters;
}

export function getChip(id: string): ChipDef {
  return must(chipIndex.get(id), '칩', id);
}
export function getChips(): readonly ChipDef[] {
  return registry.chips;
}

export function getEvent(id: string): EventDef {
  return must(eventIndex.get(id), '이벤트', id);
}
export function getEvents(): readonly EventDef[] {
  return registry.events;
}

export function getTamer(id: TamerId): TamerDef {
  return must(tamerIndex.get(id), '테이머', id);
}
export function getTamers(): readonly TamerDef[] {
  return registry.tamers;
}

/** 변이 카드 (02 15.1) */
export function getMutation(id: string): MutationDef {
  return must(mutationIndex.get(id), '변이', id);
}
export function getMutations(): readonly MutationDef[] {
  return registry.mutations;
}

/** 강적·보스의 기세 (02 17.1) */
export function getAffix(id: string): AffixDef {
  return must(affixIndex.get(id), '기세', id);
}
export function getAffixes(): readonly AffixDef[] {
  return registry.affixes;
}

/** 테이머 엔딩 글 (02 13.10) */
export function getEndingLines(id: TamerId): readonly string[] {
  return endings[id];
}

/** 막 이름과 시작 글 (화면용) */
export function getAct(act: number): ActDef {
  return must(
    acts.find((a) => a.act === act),
    '막',
    String(act),
  );
}
export type { ActDef };

/** 전투 목표 (02 19절) */
export function getGoal(id: string): GoalDef {
  return must(
    registry.goals.find((g) => g.id === id),
    '전투 목표',
    id,
  );
}
export function getGoals(): readonly GoalDef[] {
  return registry.goals;
}

/** 업적 (02 20절) */
export function getAchievement(id: string): AchievementDef {
  return must(
    achievements.find((a) => a.id === id),
    '업적',
    id,
  );
}
export function getAchievements(): readonly AchievementDef[] {
  return achievements;
}

/** 꾸미기 (02 20.4) */
export function getCosmetics(): readonly CosmeticDef[] {
  return cosmetics;
}
/** 그 업적으로 열리는 꾸미기 */
export function getCosmeticOf(achievementId: string): CosmeticDef {
  return must(
    cosmetics.find((c) => c.achievementId === achievementId),
    '꾸미기',
    achievementId,
  );
}

export interface RegistryOverride {
  cards?: CardDef[];
  forms?: FormDef[];
  enemies?: EnemyDef[];
  encounters?: EncounterDef[];
  chips?: ChipDef[];
  events?: EventDef[];
  tamers?: TamerDef[];
  mutations?: MutationDef[];
  affixes?: AffixDef[];
  constants?: Partial<Constants>;
}

function mergeById<T extends { id: string }>(base: T[], extra: T[] | undefined): T[] {
  if (!extra) return base;
  const result = base.slice();
  for (const item of extra) {
    const i = result.findIndex((x) => x.id === item.id);
    if (i >= 0) result[i] = item;
    else result.push(item);
  }
  return result;
}

/**
 * 테스트 전용 (03 8.1). 정의를 덧붙이거나(같은 id면 바꿈) 상수를 바꾸고,
 * 되돌리는 함수를 돌려줍니다. tests/ 밖에서는 부르지 않습니다.
 */
export function overrideRegistry(partial: RegistryOverride): () => void {
  const savedRegistry: Registry = { ...registry };
  const savedConstants = { ...constants };

  registry.cards = mergeById(registry.cards, partial.cards);
  registry.forms = mergeById(registry.forms, partial.forms);
  registry.enemies = mergeById(registry.enemies, partial.enemies);
  registry.encounters = mergeById(registry.encounters, partial.encounters);
  registry.chips = mergeById(registry.chips, partial.chips);
  registry.events = mergeById(registry.events, partial.events);
  registry.tamers = mergeById(registry.tamers, partial.tamers);
  registry.mutations = mergeById(registry.mutations, partial.mutations);
  registry.affixes = mergeById(registry.affixes, partial.affixes);
  // constants는 밖에서 같은 객체를 들고 있으므로 자리에서 고칩니다.
  if (partial.constants) Object.assign(constants, partial.constants);
  rebuildIndexes();

  return () => {
    Object.assign(registry, savedRegistry);
    Object.assign(constants, savedConstants);
    rebuildIndexes();
  };
}
