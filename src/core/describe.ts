// 카드·칩·인텐트 설명 글 (03 5.3). 효과 op마다 문장 틀이 하나씩 있습니다.
import {
  getAchievement,
  getCard,
  getChip,
  getEndingLines,
  getEnemy,
  getEvent,
  getGoal,
  getMutation,
  getTamer,
} from '../data/index';
import { cardCost } from './battle/cards';
import { canEvolve, evolveCost } from './battle/evolve';
import { attributeMultiplier, enemyHitDamage, playerHitDamage } from './battle/damage';
import { getMove } from './battle/enemy';
import { endTurn } from './battle/turn';
import { cloneState } from './clone';
import {
  currentPassive,
  debtOf,
  gaugeOf,
  isWeakened,
  passiveHitBonus,
  scaledAmount,
  scaledHits,
} from './passive';
import {
  affixFor,
  affixValue,
  currentForm,
  floorNonNegative,
  formPower,
  requireRun,
  unreachable,
} from './helpers';
import { constants } from '../data/index';
import type {
  BattleState,
  ChipDef,
  ChipTrigger,
  Effect,
  EnemyEffect,
  FormPassive,
  GameEvent,
  GameState,
  Keyword,
  MutationEffect,
  Rarity,
  ScaleSource,
  RunEffect,
  Stage,
  StatusId,
  Statuses,
  TamerId,
} from './types';

/** 설명 글에 지금 전투 값을 반영할 때 넘기는 것 */
export interface DescribeContext {
  state?: GameState;
  targetIndex?: number;
  /** 작은 카드용 짧은 글 (03 5.3). 전투 상태도 있으면 비례 설명("열기 1마다 +3")은 뺌: 숫자에 이미 들어 있음 */
  brief?: boolean;
}

/** 화면과 봇이 쓰는 인텐트 정보 (03 5절) */
export interface IntentView {
  moveId: string;
  name: string;
  kind: 'attack' | 'defend' | 'buff' | 'debuff' | 'mixed';
  damage?: number;
  hits?: number;
  /** 반응으로 고른 인텐트 (02 14.1, 화면에 "!" 표시) */
  reaction?: boolean;
}

const STAGE_NAMES: Record<Stage, string> = {
  rookie: '성장기',
  champion: '성숙기',
  ultimate: '완전체',
  mega: '궁극체',
};
const STATUS_NAMES: Record<StatusId, string> = {
  strength: '힘',
  weak: '약화',
  vulnerable: '취약',
};
const KEYWORD_NAMES: Record<Keyword, string> = {
  exhaust: '소멸',
  retain: '보존',
  innate: '선천',
  unplayable: '낼 수 없음',
};
const TRIGGER_NAMES: Record<ChipTrigger, string> = {
  onBattleStart: '전투 시작 때',
  onFirstTurn: '첫 턴 시작 때',
  onTurnStart: '턴 시작 때마다',
  onEvolve: '진화할 때마다',
  onCardPlayed: '카드를 낼 때마다',
};
const PILE_NAMES = { hand: '손패', discard: '버림 더미', draw: '뽑을 더미' } as const;

/** 피해량: ctx가 있으면 지금 전투 값(형태 공격력, 힘, 약화, 대상의 속성·취약)을 반영 */
function damageAmount(amount: number, ctx: DescribeContext | undefined): number {
  const state = ctx?.state;
  if (!state || state.phase !== 'battle' || !state.battle) return amount;
  const target = ctx.targetIndex;
  if (target !== undefined && state.battle.enemies[target]?.alive) {
    return playerHitDamage(state, amount, target).damage;
  }
  const raw = amount + formPower(state) + state.battle.statuses.strength + passiveHitBonus(state);
  return floorNonNegative(raw * (state.battle.statuses.weak > 0 ? constants.WEAK_MULT : 1));
}

const SOURCE_NAMES: Record<ScaleSource, string> = {
  heat: '열기 1',
  shield: '실드 1',
  strength: '힘 1',
  debt: '빚 1',
  cardsPlayed: '이번 턴에 낸 카드 1장',
};
/** 작은 카드용 짧은 이름 (03 5.3) */
const BRIEF_SOURCE_NAMES: Record<ScaleSource, string> = {
  ...SOURCE_NAMES,
  cardsPlayed: '낸 카드 1장',
};
const BRIEF_TRIGGER_NAMES: Record<ChipTrigger, string> = {
  ...TRIGGER_NAMES,
  onTurnStart: '턴마다',
};

/** 비례 설명: "열기 1마다 +3" (02 18.8) */
function scaleNotes(
  effect: Extract<Effect, { op: 'damage' | 'shield' }>,
  ctx: DescribeContext | undefined,
): string {
  const notes: string[] = [];
  const names = ctx?.brief ? BRIEF_SOURCE_NAMES : SOURCE_NAMES;
  // 전투 중의 짧은 글: 비례는 앞의 숫자에 이미 들어 있음
  const counted = ctx?.brief === true && !!ctx.state?.battle;
  const per = effect.amountPer;
  if (per && !counted) {
    // 1보다 작은 비율은 "실드 2마다 +1"로
    const text =
      per.times >= 1
        ? `${names[per.source]}마다 +${per.times}`
        : `${names[per.source].replace('1', `${Math.round(1 / per.times)}`)}마다 +1`;
    notes.push(text);
  }
  if (effect.op === 'damage' && effect.hitsPer && !counted) {
    const { source, every, max } = effect.hitsPer;
    notes.push(`${names[source].replace('1', `${every}`)}마다 +1번, 최대 +${max}번`);
  }
  if (effect.op === 'damage' && effect.vsWeakened) notes.push(`약점이면 +${effect.vsWeakened}`);
  return notes.length > 0 ? ` (${notes.join(', ')})` : '';
}

function describeEffect(effect: Effect, ctx: DescribeContext | undefined): string {
  const state = ctx?.state;
  const brief = ctx?.brief === true;
  switch (effect.op) {
    case 'damage': {
      const battle = state?.battle;
      const target = ctx?.targetIndex === undefined ? undefined : battle?.enemies[ctx.targetIndex];
      const extra = target && isWeakened(target) ? (effect.vsWeakened ?? 0) : 0;
      const base = state && battle ? scaledAmount(state, effect) + extra : effect.amount;
      const amount = damageAmount(base, ctx);
      const hits = state && battle ? scaledHits(state, effect) : (effect.hits ?? 1);
      const body =
        (hits > 1 ? `피해 ${amount} × ${hits}번` : `피해 ${amount}`) + scaleNotes(effect, ctx);
      if (effect.target === 'allEnemies') return `${brief ? '모든 적' : '모든 적에게'} ${body}`;
      if (effect.target === 'randomEnemy') return `${brief ? '무작위' : '무작위 적에게'} ${body}`;
      return body;
    }
    case 'shield': {
      const amount = state?.battle ? scaledAmount(state, effect) : effect.amount;
      return `실드 ${amount}${scaleNotes(effect, ctx)}`;
    }
    case 'draw':
      return brief ? `${effect.count}장 뽑기` : `카드 ${effect.count}장 뽑기`;
    case 'gainMemory':
      return `메모리 +${effect.amount}`;
    case 'heal':
      return `HP ${effect.amount} 회복`;
    case 'loseHp':
      return `HP ${effect.amount} 잃음`;
    case 'applyStatus': {
      const name = STATUS_NAMES[effect.status];
      if (effect.target === 'self') {
        return effect.status === 'strength'
          ? `힘 +${effect.amount}`
          : `자신에게 ${name} ${effect.amount}`;
      }
      if (effect.target === 'allEnemies') {
        return `${brief ? '모든 적' : '모든 적에게'} ${name} ${effect.amount}`;
      }
      return brief ? `${name} ${effect.amount}` : `대상에게 ${name} ${effect.amount}`;
    }
    case 'freeEvolve':
      return brief ? '이번 턴 진화 비용 0' : '이번 턴 다음 진화 비용 0';
    case 'addCard':
      return `${getCard(effect.cardId).name} ${effect.count}장을 ${PILE_NAMES[effect.to]}에 넣음`;
    case 'ifStage':
      return conditional(
        brief ? briefStage(effect.min) : `${STAGE_NAMES[effect.min]} 이상이면`,
        effect.then,
        effect.else,
        ctx,
      );
    case 'ifEvolvedThisTurn':
      return conditional(
        brief ? '진화한 턴엔' : '이번 턴에 진화했으면',
        effect.then,
        effect.else,
        ctx,
      );
    case 'ifNthCardThisTurn':
      return `${brief ? '' : '이번 턴 '}${effect.n}번째 카드면 ${joinWithAnd(effect.then, ctx)}`;
    case 'gainHeat':
      return `열기 +${effect.amount}`;
    case 'clearHeat':
      return '열기를 모두 씀';
    case 'foxfire':
      if (effect.perCard && brief) return `여우불 ${effect.count}발, 낸 카드 1장마다 +1발`;
      return effect.perCard
        ? `여우불 ${effect.count}발과 이번 턴에 낸 카드 1장마다 1발 더`
        : `여우불 ${effect.count}발`;
    case 'gainFoxfire':
      return `${brief ? '' : '이번 전투 동안 '}연계 여우불 +${effect.amount}발`;
    case 'ifTargetWeakened':
      return conditional(brief ? '약점이면' : '대상이 약점이면', effect.then, effect.else, ctx);
    case 'ifDebt':
      return conditional(
        brief ? '당겨썼으면' : '메모리를 당겨쓴 상태면',
        effect.then,
        effect.else,
        ctx,
      );
    case 'ifPlayedThisTurn':
      return conditional(
        brief ? `${effect.min}장 낸 뒤면` : `이번 턴에 이미 ${effect.min}장 이상 냈으면`,
        effect.then,
        effect.else,
        ctx,
      );
  }
}

/** 짧은 글의 단계 조건: "성숙기부터". 마지막 단계는 "궁극체면" */
function briefStage(min: Stage): string {
  return min === 'mega' ? `${STAGE_NAMES[min]}면` : `${STAGE_NAMES[min]}부터`;
}

/** 짧은 글: '아니면' 쪽 효과가 앞쪽에도 모두 있으면 앞쪽에만 있는 것을 돌려줌. 아니면 null */
function extraOnly(then: readonly Effect[], otherwise: readonly Effect[]): Effect[] | null {
  const rest = [...then];
  for (const effect of otherwise) {
    const key = JSON.stringify(effect);
    const at = rest.findIndex((e) => JSON.stringify(e) === key);
    if (at < 0) return null;
    rest.splice(at, 1);
  }
  return rest.length > 0 ? rest : null;
}

function conditional(
  condition: string,
  then: readonly Effect[],
  otherwise: readonly Effect[] | undefined,
  ctx: DescribeContext | undefined,
): string {
  const thenText = joinWithAnd(then, ctx);
  // '아니면'이 없는 조건은 앞 효과에 더해지는 것 (02 9절 "피해 6 더")
  if (!otherwise || otherwise.length === 0) return `${condition} ${thenText} 더`;
  if (ctx?.brief) {
    // 어느 쪽이든 받는 효과는 한 번만 씀: "1장 뽑기. 성숙기부터 메모리 +2 더"
    const extra = extraOnly(then, otherwise);
    if (extra) {
      return `${joinWithAnd(otherwise, ctx)}. ${condition} ${joinWithAnd(extra, ctx)} 더`;
    }
  }
  return `${condition} ${thenText}, 아니면 ${joinWithAnd(otherwise, ctx)}`;
}

/** 숫자를 읽었을 때 받침이 있는지 (0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔은 받침 있음) */
const DIGIT_HAS_FINAL = '1101001110';

/** 앞 글자에 받침이 있으면 '과', 없으면 '와' */
export function andParticle(text: string): '와' | '과' {
  const last = text.trimEnd().slice(-1);
  if (last >= '0' && last <= '9') return DIGIT_HAS_FINAL[Number(last)] === '1' ? '과' : '와';
  const code = last.charCodeAt(0) - 0xac00;
  if (code >= 0 && code < 11172) return code % 28 === 0 ? '와' : '과';
  return '와';
}

function joinEffects(
  effects: readonly Effect[],
  ctx: DescribeContext | undefined,
  separator: string,
): string {
  return effects.map((e) => describeEffect(e, ctx)).join(separator);
}

function joinWithAnd(effects: readonly Effect[], ctx: DescribeContext | undefined): string {
  return effects
    .map((e) => describeEffect(e, ctx))
    .reduce((acc, t) => (acc === '' ? t : `${acc}${andParticle(acc)} ${t}`), '');
}

function sentences(parts: string[]): string {
  return parts
    .filter((p) => p.length > 0)
    .map((p) => `${p}.`)
    .join(' ');
}

export function describeCard(defId: string, upgraded: boolean, ctx?: DescribeContext): string {
  const def = getCard(defId);
  const face = upgraded ? def.upgraded : def.base;
  const parts = face.effects.map((e) => describeEffect(e, ctx));
  if (face.companion) {
    const c = face.companion;
    if (c.trigger && c.effects) {
      // 동료의 효과는 전투 상태를 넣지 않은 기본 값으로
      const names = ctx?.brief ? BRIEF_TRIGGER_NAMES : TRIGGER_NAMES;
      const inner = ctx?.brief ? { brief: true } : undefined;
      parts.push(`동료: ${names[c.trigger]} ${joinEffects(c.effects, inner, ', ')}`);
    }
    if (c.modifiers) {
      parts.push(...describeModifiers(c.modifiers).map((t) => `동료: ${t}`));
    }
  }
  for (const keyword of face.keywords ?? []) parts.push(KEYWORD_NAMES[keyword]);
  return sentences(parts);
}

function describeModifiers(modifiers: NonNullable<ChipDef['modifiers']>): string[] {
  const parts: string[] = [];
  const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  if (modifiers.evolveCostDelta) parts.push(`진화 비용 ${signed(modifiers.evolveCostDelta)}`);
  if (modifiers.evolveWaitBonus) {
    parts.push(`기다린 턴마다 진화 비용 ${signed(-modifiers.evolveWaitBonus)} 더`);
  }
  if (modifiers.battleBitsBonus) {
    parts.push(`전투 보상 비트 ${signed(modifiers.battleBitsBonus)}`);
  }
  if (modifiers.handSizeBonus) {
    parts.push(`턴 시작에 뽑는 카드 ${signed(modifiers.handSizeBonus)}장`);
  }
  if (modifiers.maxHpBonus) parts.push(`최대 HP ${signed(modifiers.maxHpBonus)}`);
  if (modifiers.handGroups && modifiers.handGroups >= 2) {
    parts.push(`매 턴 카드를 두 묶음으로 뽑아 하나를 고름`);
  }
  if (modifiers.firstCardCostDelta) {
    parts.push(`매 턴 처음 내는 카드의 비용 ${signed(modifiers.firstCardCostDelta)}`);
  }
  return parts;
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** 변이 효과 하나의 설명 (02 15.1) */
export function describeMutationEffect(effect: MutationEffect): string {
  switch (effect.op) {
    case 'enemyHpPct':
      return `모든 적 최대 HP ${signed(effect.pct)}%`;
    case 'enemyDamagePct':
      return `적의 공격 피해 ${signed(effect.pct)}%`;
    case 'maxHp':
      return `최대 HP ${signed(effect.amount)}`;
    case 'startBits':
      return `시작 비트 ${signed(effect.amount)}`;
    case 'shopPricePct':
      return `상점 가격 ${signed(effect.pct)}%`;
    case 'rewardCards':
      return `전투 보상 카드 고르기 ${signed(effect.amount)}장`;
    case 'modifiers':
      return describeModifiers(effect.modifiers).join(', ');
    default:
      return unreachable(effect, '변이 효과');
  }
}

/** 변이의 좋은 점과 나쁜 점 글 (02 15.1, 화면의 변이 카드·덱 정보 창) */
export function describeMutation(mutationId: string): { good: string; bad: string } {
  const def = getMutation(mutationId);
  return {
    good: def.good.map(describeMutationEffect).join(', '),
    bad: def.bad.map(describeMutationEffect).join(', '),
  };
}

/** 엔딩 장면 (02 13.10): 판을 이겼을 때만 그 테이머의 글, 아니면 null */
export function describeEnding(state: GameState): readonly string[] | null {
  if (state.phase !== 'runWon' || !state.run) return null;
  return getEndingLines(state.run.tamerId);
}

/** 형태 패시브 설명 (02 18절) */
export function describePassive(passive: FormPassive): string {
  const parts: string[] = [];
  const { heat, combo, shieldKeepPct, prey, debt, guard } = passive;
  if (heat) {
    parts.push(`공격 카드를 낼 때마다 열기 +${heat.perAttack}`);
    parts.push(`열기 1마다 피해 +${heat.damage}`);
    if (heat.onEvolve) parts.push(`이 형태가 될 때 열기 +${heat.onEvolve}`);
    const cool =
      heat.coolTo === undefined ? '' : heat.coolTo === 0 ? '모두 식음' : `${heat.coolTo}까지 식음`;
    const burn = heat.burnHp > 0 ? `HP ${heat.burnHp} ${cool ? '잃고 ' : '잃음'}` : '';
    parts.push(`턴 끝에 열기가 ${heat.limit}보다 많으면 ${burn}${cool}`);
  }
  if (combo) {
    const from = combo.every > 2 ? `한 턴에 ${combo.every}장째부터 ` : '';
    parts.push(`공격과 스킬을 번갈아 내면 ${from}이을 때마다 여우불 ${combo.shots}발`);
    if (combo.shield) parts.push(`그때마다 실드 ${combo.shield}`);
    parts.push(`여우불: 무작위 적에게 피해 ${combo.damage}`);
  }
  if (shieldKeepPct) parts.push(`턴이 지나도 실드가 ${shieldKeepPct}% 남음`);
  if (prey) {
    parts.push(`약점(약화·취약)인 적에게 주는 피해 +${prey.damage}`);
    if (prey.killStrength) parts.push(`적을 쓰러뜨리면 힘 +${prey.killStrength}`);
  }
  if (debt) {
    parts.push(`빚 1마다 피해 +${debt.damage}`);
    parts.push('빚: 당겨쓴 메모리. 다음 턴 끝까지 이어짐');
  }
  if (guard) {
    parts.push(`적의 공격을 실드로 모두 막으면 힘 +${guard.strength}`);
    if (guard.turnShield) parts.push(`턴 시작에 실드 ${guard.turnShield}`);
  }
  return sentences(parts);
}

/** 화면에 늘 보일 패시브 게이지. 없으면 null */
export interface GaugeView {
  name: string;
  value: number;
  /** 열기: 넘으면 HP를 잃는 값 */
  limit?: number;
  /** 연계: 다음에 이을 종류와 그때 나갈 여우불. 아직 안 이었으면 더해진 여우불 */
  extra?: string;
}

export function describeGauge(state: GameState): GaugeView | null {
  const passive = currentPassive(state);
  const battle = state.battle;
  if (!passive || !battle) return null;
  if (passive.heat) return { name: '열기', value: gaugeOf(state), limit: passive.heat.limit };
  if (passive.combo) {
    const { every, shots } = passive.combo;
    const more = gaugeOf(state);
    const { chain } = battle;
    if (!chain) {
      return { name: '연계', value: 0, ...(more > 0 ? { extra: `여우불 +${more}` } : {}) };
    }
    const next = chain.attack ? '스킬' : '공격';
    return {
      name: '연계',
      value: chain.length,
      extra: chain.length + 1 >= every ? `${next}이면 여우불 ${shots + more}` : `다음은 ${next}`,
    };
  }
  if (passive.debt) return { name: '빚', value: debtOf(state) };
  return null;
}

export function describeChip(chipId: string): string {
  const chip = getChip(chipId);
  const parts: string[] = [];
  if (chip.trigger && chip.effects) {
    parts.push(`${TRIGGER_NAMES[chip.trigger]} ${joinEffects(chip.effects, undefined, ', ')}`);
  }
  if (chip.modifiers) parts.push(...describeModifiers(chip.modifiers));
  return sentences(parts);
}

/** 업적의 조건 (02 20.2) */
export function describeAchievement(id: string): string {
  const { condition: c } = getAchievement(id);
  if (c.kind === 'hazard') return `디지털 해저드 ${c.level}단계 이상으로 이기기`;
  if (c.kind === 'codex') {
    return c.list === 'forms' ? '도감의 모든 형태로 진화해 보기' : '도감의 모든 적 만나기';
  }
  switch (c.kind) {
    case 'bossTurns':
      return `보스를 ${c.turns}턴 안에 이기기`;
    case 'unhurt': {
      const limit = c.turnLimit
        ? ` (${getTamer(c.turnLimit.tamerId).name}: ${c.turnLimit.turns}턴 안에)`
        : '';
      return `${c.act}막 ${c.battle === 'elite' ? '강적을' : '보스를'} HP를 잃지 않고 이기기${limit}`;
    }
    case 'runGoals':
      return `한 판에서 전투 목표 ${c.count}번 해내기`;
    case 'turnKills':
      return `한 턴에 적 ${c.count}마리 쓰러뜨리기`;
    case 'smallDeck':
      return `덱 ${c.max}장 이하로 3막 깨기`;
    case 'shopNoSpend':
      return '상점에 들르고도 비트를 한 번도 쓰지 않고 3막 깨기';
    case 'runElites':
      return `강적을 ${c.count}번 이상 이기고 3막 깨기`;
    case 'mutantWin':
      return '변이를 고른 판에서 3막 깨기';
  }
  const who = getTamer(c.tamerId).name;
  switch (c.kind) {
    case 'win':
      return `${who}: 3막을 깨고 이기기`;
    case 'heat':
      return `${who}: 열기를 ${c.value}까지 올리기`;
    case 'chain':
      return `${who}: 한 턴에 공격과 스킬을 번갈아 ${c.value}장 잇기`;
    case 'shield':
      return `${who}: 실드를 ${c.value}까지 쌓기`;
    case 'weakHit':
      return `${who}: 약화나 취약에 걸린 적에게 한 번에 피해 ${c.value} 주기`;
    case 'debtHit':
      return `${who}: 메모리를 ${c.debt} 당겨쓴 힘으로 한 번에 피해 ${c.value} 주기`;
    case 'guards':
      return `${who}: 한 전투에서 적의 공격을 실드로 ${c.value}번 다 막아 힘 얻기`;
  }
}

/** 전투 목표의 조건 (02 19.1) */
export function describeGoal(goalId: string, act: number): string {
  const goal = getGoal(goalId);
  if (goal.maxTurns) return `${affixValue(goal.maxTurns, act)}턴 안에 이기기`;
  if (goal.noHpLoss) return 'HP 안 잃고 이기기';
  return '필살기로 끝내기';
}

/** 기세 설명 글: 그 막과 전투 종류의 수치로 (02 17.1, 17.5) */
export function describeAffix(affixId: string, act: number, kind: BattleState['kind']): string {
  const affix = affixFor(affixId, kind);
  const v = (values: readonly number[] | undefined) => affixValue(values, act);
  const parts: string[] = [];
  if (v(affix.strength) > 0) parts.push(`전투 시작에 힘 +${v(affix.strength)}`);
  if (v(affix.maxHpPct) > 0) parts.push(`최대 HP +${v(affix.maxHpPct)}%`);
  if (v(affix.afterMoveShield) > 0) parts.push(`행동한 뒤 실드 ${v(affix.afterMoveShield)}`);
  if (v(affix.afterMoveHeal) > 0) parts.push(`행동한 뒤 HP ${v(affix.afterMoveHeal)} 회복`);
  if (affix.playerStatus && v(affix.playerStatus.amount) > 0) {
    const name = STATUS_NAMES[affix.playerStatus.status];
    parts.push(`전투 시작에 나에게 ${name} ${v(affix.playerStatus.amount)}`);
  }
  if (affix.addCards && v(affix.addCards.count) > 0) {
    const name = getCard(affix.addCards.cardId).name;
    parts.push(`전투 시작에 뽑을 더미에 ${name} ${v(affix.addCards.count)}장`);
  }
  return sentences(parts);
}

function intentCategory(effect: EnemyEffect): IntentView['kind'] {
  switch (effect.op) {
    case 'attack':
      return 'attack';
    case 'shield':
      return 'defend';
    case 'applyStatus':
      return effect.target === 'self' ? 'buff' : 'debuff';
    case 'addCard':
      return 'debuff';
  }
}

export function describeIntent(state: GameState, enemyIndex: number): IntentView {
  const enemy = state.battle?.enemies[enemyIndex];
  if (!enemy) throw new Error(`없는 적 위치: ${enemyIndex}`);
  getEnemy(enemy.defId);
  const move = getMove(enemy, enemy.intentMoveId);
  const kinds = new Set(move.effects.map(intentCategory));
  const [only] = [...kinds];
  const view: IntentView = {
    moveId: move.id,
    name: move.name,
    kind: kinds.size === 1 && only ? only : 'mixed',
  };
  if (enemy.reacting) view.reaction = true;
  const attack = move.effects.find((e) => e.op === 'attack');
  if (attack && attack.op === 'attack') {
    view.damage = enemyHitDamage(state, attack.amount, enemyIndex).damage;
    view.hits = attack.hits ?? 1;
  }
  return view;
}

/** 적 행동 효과 하나의 글. hit: 실제 피해를 알 때 (없으면 정의에 적힌 값) */
function describeEnemyEffect(effect: EnemyEffect, hit?: number): string {
  switch (effect.op) {
    case 'attack': {
      const hits = effect.hits ?? 1;
      const damage = hit ?? effect.amount;
      return hits > 1 ? `피해 ${damage} × ${hits}번` : `피해 ${damage}`;
    }
    case 'shield':
      return `실드 ${effect.amount} 얻음`;
    case 'applyStatus': {
      const name = STATUS_NAMES[effect.status];
      if (effect.target === 'player') return `나에게 ${name} ${effect.amount}`;
      return effect.status === 'strength'
        ? `힘 ${signed(effect.amount)}`
        : `자신에게 ${name} ${effect.amount}`;
    }
    case 'addCard':
      return `${getCard(effect.cardId).name} ${effect.count}장을 내 ${PILE_NAMES[effect.to]}에 넣음`;
    default:
      return unreachable(effect, '적 행동 효과');
  }
}

/**
 * 적 행동 하나의 내용 (효과를 일어나는 순서대로).
 * attackHits: 공격 효과마다의 hit 하나 피해. 없으면 정의에 적힌 값 (도감)
 */
export function describeEnemyMove(
  enemyId: string,
  moveId: string,
  attackHits: readonly number[] = [],
): string {
  const move = getEnemy(enemyId).moves.find((m) => m.id === moveId);
  if (!move) throw new Error(`적 ${enemyId}에게 없는 행동: ${moveId}`);
  let attack = 0;
  return move.effects
    .map((e) => describeEnemyEffect(e, e.op === 'attack' ? attackHits[attack++] : undefined))
    .join(', ');
}

/**
 * 지금 턴을 끝내면 그 적의 공격 효과마다 hit 하나의 피해 (막기 전).
 * 복사본에 실제 턴 끝(02 3.10)을 돌려, 당겨쓴 가속·줄어드는 취약·같은 턴에 먼저 거는 취약까지 같음.
 */
function previewAttackHits(state: GameState, enemyIndex: number): number[] {
  const sim = cloneState(state);
  // 중간에 쓰러져 남은 공격이 빠지지 않게 (이 값은 이번 적 턴의 피해에 영향 없음)
  requireRun(sim).hp = Number.MAX_SAFE_INTEGER;
  const enemy = sim.battle?.enemies[enemyIndex];
  if (!enemy) throw new Error(`없는 적 위치: ${enemyIndex}`);
  const move = getMove(enemy, enemy.intentMoveId);
  const events: GameEvent[] = [];
  endTurn(sim, events);
  const amounts = events.flatMap((e) =>
    e.type === 'damage' && e.source === enemyIndex ? [e.amount] : [],
  );
  const result: number[] = [];
  let at = 0;
  for (const effect of move.effects) {
    if (effect.op !== 'attack') continue;
    const amount = amounts[at];
    if (amount !== undefined) result.push(amount);
    at += effect.hits ?? 1;
  }
  return result;
}

/** 적 정보 창에 보일 다음 행동. 지금 보여 준 행동만 알려 주고 그다음 순환은 알려 주지 않음 */
export interface IntentDetail {
  name: string;
  text: string;
  /** 반응으로 끼어든 행동인지 (02 14.1) */
  reaction: boolean;
  /** 턴을 끝내면 들어올 피해가 인텐트 표시(지금 상태 기준)와 다르면 그 표시의 값 */
  badgeDamage?: number;
}

export function describeIntentDetail(state: GameState, enemyIndex: number): IntentDetail {
  const enemy = state.battle?.enemies[enemyIndex];
  if (!enemy) throw new Error(`없는 적 위치: ${enemyIndex}`);
  const intent = describeIntent(state, enemyIndex);
  const hits = previewAttackHits(state, enemyIndex);
  const detail: IntentDetail = {
    name: intent.name,
    text: describeEnemyMove(enemy.defId, enemy.intentMoveId, hits),
    reaction: enemy.reacting,
  };
  if (intent.damage !== undefined && hits[0] !== undefined && hits[0] !== intent.damage) {
    detail.badgeDamage = intent.damage;
  }
  return detail;
}

/** 상태 효과 하나의 이름·수치·뜻 (02 1절) */
export interface StatusView {
  id: StatusId | 'accel';
  name: string;
  amount: number;
  text: string;
}

/** 걸려 있는 상태 효과의 뜻 (0인 것은 뺌). accel은 적만 */
export function describeStatuses(
  statuses: Statuses,
  owner: 'player' | 'enemy',
  accel = 0,
): StatusView[] {
  const fades =
    owner === 'player' ? '내 턴을 끝낼 때마다 1씩 줄어듦' : '이 적의 차례가 끝날 때마다 1씩 줄어듦';
  const texts: Record<StatusId, string> = {
    strength: `공격 한 번마다 피해 ${signed(statuses.strength)}, 전투가 끝날 때까지`,
    weak: `주는 공격 피해 ×${constants.WEAK_MULT}, ${fades}`,
    vulnerable: `받는 공격 피해 ×${constants.VULNERABLE_MULT}, ${fades}`,
  };
  const views: StatusView[] = (Object.keys(texts) as StatusId[])
    .filter((id) => statuses[id] !== 0)
    .map((id) => ({ id, name: STATUS_NAMES[id], amount: statuses[id], text: texts[id] }));
  if (accel > 0) {
    const pct = Math.round(constants.ACCEL_PER_POINT * accel * 100);
    views.push({
      id: 'accel',
      name: '가속',
      amount: accel,
      text: `다음 공격 피해 +${pct}%, 공격하면 사라짐`,
    });
  }
  return views;
}

/** 지금 형태와 그 적의 속성 상성 배율 (02 3.8). deal: 내 공격, take: 적의 공격 */
export function describeMatchup(
  state: GameState,
  enemyIndex: number,
): { deal: number; take: number } {
  const enemy = state.battle?.enemies[enemyIndex];
  if (!enemy) throw new Error(`없는 적 위치: ${enemyIndex}`);
  const mine = currentForm(state).attribute;
  const theirs = getEnemy(enemy.defId).attribute;
  return { deal: attributeMultiplier(mine, theirs), take: attributeMultiplier(theirs, mine) };
}

/** 손패 카드를 지금 낼 때의 비용 (처음 내는 카드 할인 포함). 손패에 없으면 null */
export function previewCardCost(state: GameState, cardUid: number): number | null {
  const card = state.battle?.hand.find((c) => c.uid === cardUid);
  return card ? cardCost(state, card) : null;
}

/** 지금 진화 비용 (못 하면 null) */
export function previewEvolveCost(state: GameState): number | null {
  return canEvolve(state) ? evolveCost(state) : null;
}

/**
 * 손패 카드 또는 진화에 메모리를 쓴 뒤 바로 턴을 끝내면 적이 얻을 가속 (02 3.6).
 * 0이면 당겨쓰지 않음. 화면의 당겨쓰기 경고에 씁니다 (03 9.2).
 */
export function previewOverdraw(state: GameState, what: { cardUid: number } | 'evolve'): number {
  const battle = state.battle;
  if (!battle) return 0;
  let cost: number | null;
  if (what === 'evolve') {
    cost = evolveCost(state);
  } else {
    const card = battle.hand.find((c) => c.uid === what.cardUid);
    cost = card ? cardCost(state, card) : null;
  }
  if (cost === null) return 0;
  return Math.max(0, cost - battle.memory);
}

const RARITY_NAMES: Record<Rarity, string> = {
  basic: '기본',
  common: '일반',
  uncommon: '고급',
  rare: '희귀',
  special: '특수',
};

/** 런 효과 하나의 설명 (이벤트 선택지 등, 02 7.5) */
function describeRunEffect(effect: RunEffect): string {
  switch (effect.op) {
    case 'heal':
      return `HP ${effect.amount} 회복`;
    case 'loseHp':
      return `HP ${effect.amount} 잃음`;
    case 'gainBits':
      return `${effect.amount} 비트`;
    case 'addRandomCard':
      return `무작위 ${RARITY_NAMES[effect.rarity]} 카드 1장`;
    case 'offerCards':
      return `${effect.upgraded ? '강화된 ' : ''}${
        effect.rarity ? `${RARITY_NAMES[effect.rarity]} ` : ''
      }카드 ${effect.count}장 중 1장 고르기`;
    case 'changeMaxHp':
      return effect.amount >= 0 ? `최대 HP +${effect.amount}` : `최대 HP ${effect.amount}`;
    case 'removeCard':
      return '덱에서 카드 1장을 골라 지움';
    case 'upgradeCard':
      return '카드 1장을 골라 강화';
    case 'addRandomChip':
      return '무작위 디아크 칩 1개';
    case 'addCard':
      return `${getCard(effect.cardId).name} 1장을 덱에`;
  }
}

/** 디지털 해저드 단계 하나의 규칙 글 (02 13.6) */
export function describeHazardRule(level: number): string {
  const c = constants;
  const L = c.HAZARD_LEVEL;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  switch (level) {
    case L.enemyHp:
      return `모든 적의 최대 HP +${c.HAZARD_ENEMY_HP_PCT - 100}%`;
    case L.restHeal:
      return `휴식의 회복이 최대 HP의 ${pct(c.HAZARD_REST_HEAL_PCT)}`;
    case L.mapRows:
      return `지도 ${c.HAZARD_MAP_ROWS.map((r) => r + 1).join('·')}행에 강적이 더 자주 나오고, 강적의 칩이 ${c.HAZARD_ELITE_CHIPS}개`;
    case L.maxHp:
      return `최대 HP -${100 - c.HAZARD_MAX_HP_PCT}%`;
    case L.startCurse:
      return `시작 덱에 ${getCard(c.HAZARD_START_CURSE).name} 1장`;
    case L.enemyDamage:
      return `적의 공격 피해 +${Math.round((c.HAZARD_ENEMY_DAMAGE_MULT - 1) * 100)}%`;
    case L.actClearHeal:
      return `막 클리어 회복이 최대 HP의 ${pct(c.HAZARD_ACT_CLEAR_HEAL_PCT)}`;
    case L.shopPrice:
      return `상점 가격 +${c.HAZARD_SHOP_PRICE_PCT - 100}%`;
    case L.bossHp:
      return `보스의 최대 HP +${c.HAZARD_BOSS_HP_PCT - 100}% 더`;
    case L.rewardOffer:
      return `전투 보상 카드 고르기가 ${c.HAZARD_REWARD_OFFER_SIZE}장`;
    default:
      return '';
  }
}

/** 단계 N이면 1~N의 규칙 글 (02 13.6: 모두 적용) */
export function describeHazard(level: number): string[] {
  return Array.from({ length: level }, (_, i) => describeHazardRule(i + 1));
}

/** 테이머 특성 설명 (숨은 칩과 판 시작 런 효과, 02 8절, 12.3) */
export function describeTamer(tamerId: TamerId): string {
  const tamer = getTamer(tamerId);
  const parts = [
    ...tamer.startChips.filter((id) => getChip(id).hidden).map((id) => describeChip(id)),
    ...tamer.startEffects.map((e) => `판 시작에 ${describeRunEffect(e)}.`),
  ];
  return parts.join(' ');
}

/** 이벤트 선택지의 결과 설명. 효과가 없으면 '아무 일도 없음' */
export function describeEventChoice(eventId: string, index: number): string {
  const choice = getEvent(eventId).choices[index];
  if (!choice) throw new Error(`없는 선택지: ${eventId} ${index}`);
  if (choice.effects.length === 0) return '아무 일도 없음';
  return choice.effects.map(describeRunEffect).join(', ');
}
