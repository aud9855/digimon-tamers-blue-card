// 02 7.6 막 보스 뒤
import { constants, getChips } from '../../data/index';
import { gainChip } from '../chips';
import { shuffle } from '../rng';
import { setPhase } from '../phase';
import { heal } from '../battle/damage';
import { hazardOn, nextStage, requireRun } from '../helpers';
import type { GameEvent, GameState } from '../types';
import { generateMap } from './map';

/** 카드 고르기가 끝나면 actClear 국면이 되고, 이때 한꺼번에 적용 */
export function enterActClear(state: GameState, events: GameEvent[]): void {
  const run = requireRun(state);
  const pct = hazardOn(state, 'actClearHeal')
    ? constants.HAZARD_ACT_CLEAR_HEAL_PCT
    : constants.ACT_CLEAR_HEAL_PCT;
  heal(state, events, Math.floor(run.maxHp * pct));
  const unlocked = nextStage(run.maxStage);
  if (unlocked) {
    run.maxStage = unlocked;
    events.push({ type: 'stageUnlocked', stage: unlocked });
  }
  run.maxMemory += constants.ACT_CLEAR_MAX_MEMORY_GAIN;
  // 새로 열린 단계의 형태 특성을 고름 (02 12.5), 보스 칩 후보 (02 17.2)
  const bossChips = getChips()
    .filter((c) => c.boss && !run.chips.includes(c.id))
    .map((c) => c.id);
  const bossChipIds = shuffle(state, 'reward', bossChips).slice(0, constants.BOSS_CHIP_OFFER_SIZE);
  state.pending = {
    kind: 'actClear',
    traitStage: unlocked,
    bossChipIds: bossChipIds.length > 0 ? bossChipIds : null,
  };
  setPhase(state, events, 'actClear');
}

/** 형태 특성 고르기 (02 12.5) */
export function chooseFormTrait(state: GameState, events: GameEvent[], index: number): void {
  const run = requireRun(state);
  const pending = state.pending;
  const traitId = constants.FORM_TRAITS[index];
  if (pending?.kind !== 'actClear' || !pending.traitStage || !traitId) {
    throw new Error('형태 특성을 고를 수 없습니다');
  }
  run.formTraits[pending.traitStage] = traitId;
  events.push({ type: 'formTraitChosen', stage: pending.traitStage, traitId });
  pending.traitStage = null;
}

/** 보스 칩 고르기 (02 17.2) */
export function chooseBossChip(state: GameState, events: GameEvent[], index: number): void {
  const pending = state.pending;
  const chipId = pending?.kind === 'actClear' ? pending.bossChipIds?.[index] : undefined;
  if (pending?.kind !== 'actClear' || !chipId) throw new Error('보스 칩을 고를 수 없습니다');
  gainChip(state, events, chipId);
  pending.bossChipIds = null;
}

/** 판 전체에서 지나온 칸 수 (지금 칸 포함). 결과 화면용 */
export function totalNodesVisited(state: GameState): number {
  const run = state.run;
  return run ? run.pastNodes + run.path.length : 0;
}

/** proceed: 다음 막 지도를 만들고 map으로 */
export function startNextAct(state: GameState, events: GameEvent[]): void {
  const run = requireRun(state);
  run.act += 1;
  run.map = generateMap(state, run.act);
  run.nodeId = null;
  run.pastNodes += run.path.length;
  run.path = [];
  state.pending = null;
  setPhase(state, events, 'map');
}
