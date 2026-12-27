// 모든 타입 (03 4절). 필드를 더하면 03 문서도 함께 고칩니다.

export type Stage = 'rookie' | 'champion' | 'ultimate' | 'mega';
export type Attribute = 'vaccine' | 'data' | 'virus' | 'none';
export type StatusId = 'strength' | 'weak' | 'vulnerable';
export type TamerId = 'takato' | 'rika' | 'henry' | 'ai_mako' | 'ryo' | 'jeri';
export type CardType = 'attack' | 'skill' | 'signature' | 'curse' | 'companion';
/** 형태 특성 (02 12.5) */
export type FormTraitId = 'tough' | 'sharp';
export type Rarity = 'basic' | 'common' | 'uncommon' | 'rare' | 'special';
export type Keyword = 'exhaust' | 'retain' | 'innate' | 'unplayable';

// ── 효과 (02 4.3) ──
export type Effect =
  | {
      op: 'damage';
      amount: number;
      hits?: number;
      target: 'enemy' | 'allEnemies' | 'randomEnemy';
      /** 비례 (02 18.8) */
      amountPer?: AmountPer;
      hitsPer?: { source: ScaleSource; every: number; max: number };
      /** 약점(약화·취약)인 적에게 hit마다 더함 */
      vsWeakened?: number;
    }
  | { op: 'shield'; amount: number; amountPer?: AmountPer }
  | { op: 'draw'; count: number }
  | { op: 'gainMemory'; amount: number }
  | { op: 'heal'; amount: number }
  | { op: 'loseHp'; amount: number }
  | {
      op: 'applyStatus';
      status: StatusId;
      amount: number;
      target: 'enemy' | 'allEnemies' | 'self';
    }
  | { op: 'freeEvolve' }
  | { op: 'addCard'; cardId: string; to: 'hand' | 'discard' | 'draw'; count: number }
  | { op: 'ifStage'; min: Stage; then: Effect[]; else?: Effect[] }
  | { op: 'ifEvolvedThisTurn'; then: Effect[]; else?: Effect[] }
  /** 이 카드보다 먼저 이번 턴에 낸 카드가 min장 이상이면 (02 12.11) */
  | { op: 'ifPlayedThisTurn'; min: number; then: Effect[]; else?: Effect[] }
  /** 방금 낸 카드가 이번 턴 n번째면. 칩의 onCardPlayed 효과에서만 (02 4.3) */
  | { op: 'ifNthCardThisTurn'; n: number; then: Effect[] }
  // ── 형태 패시브와 이어지는 효과 (02 18.8) ──
  | { op: 'gainHeat'; amount: number }
  | { op: 'clearHeat' }
  /** 여우불 쏘기. perCard면 이번 턴에 이미 낸 카드 수만큼 더 */
  | { op: 'foxfire'; count: number; perCard?: boolean }
  /** 이번 전투 동안 연계 때 여우불 발 수를 더함 */
  | { op: 'gainFoxfire'; amount: number }
  | { op: 'ifTargetWeakened'; then: Effect[]; else?: Effect[] }
  /** 지금 메모리가 0보다 작으면 (이 카드의 비용을 낸 뒤) */
  | { op: 'ifDebt'; then: Effect[]; else?: Effect[] };

/** 비례 효과가 보는 값 (02 18.8) */
export type ScaleSource = 'heat' | 'shield' | 'strength' | 'debt' | 'cardsPlayed';
export interface AmountPer {
  source: ScaleSource;
  times: number;
}

/** 형태 패시브 (02 18절). 테이머마다 한 가지 싸우는 법, 형태마다 수치가 다름 */
export interface FormPassive {
  name: string;
  /** 과열: 공격 카드를 낼 때마다 열기, 열기마다 피해. 턴 끝에 limit을 넘으면 HP를 잃고 식음 */
  heat?: {
    perAttack: number;
    damage: number;
    limit: number;
    burnHp: number;
    onEvolve?: number;
    /** limit을 넘긴 턴 끝에 열기가 이 값이 됨. 없으면 식지 않음 */
    coolTo?: number;
  };
  /** 연계: 공격과 스킬을 번갈아 every장째부터 이을 때마다 여우불 */
  combo?: { every: number; damage: number; shots: number; shield?: number };
  /** 요새 사격: 턴 시작에 남는 실드 퍼센트 */
  shieldKeepPct?: number;
  /** 약점 사냥 */
  prey?: { damage: number; killStrength?: number };
  /** 한계 돌파: 빚 1마다 피해. 빚은 다음 턴까지 이어짐 */
  debt?: { damage: number };
  /** 수호와 단련: 공격을 실드로 다 막으면 힘. turnShield는 턴 시작 실드 */
  guard?: { strength: number; turnShield?: number };
}

// ── 정의 (src/data가 채움, 바뀌지 않음) ──
/** 동료 효과 (02 12.6): 칩과 같은 구조 */
export interface CompanionEffect {
  trigger?: ChipTrigger;
  effects?: Effect[];
  modifiers?: { evolveCostDelta?: number };
}
export interface CardFace {
  cost: number;
  effects: Effect[];
  keywords?: Keyword[];
  /** 동료 카드만: 동료 자리에 있는 동안의 효과 */
  companion?: CompanionEffect;
}
export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  rarity: Rarity;
  pool: TamerId | 'neutral' | 'none'; // 'none': 보상·상점에 안 나옴
  /** 이 테이머의 판에는 보상·상점에 나오지 않음 (02 16.1: 자기 자신인 동료 카드) */
  notFor?: TamerId[];
  base: CardFace;
  upgraded: CardFace;
}
export interface FormDef {
  id: string;
  name: string;
  line: string; // line: 계열 id (예: 'guilmon')
  stage: Stage;
  attribute: Attribute;
  tempHp: number;
  power: number;
  signatureCardId?: string;
  /** 폭주 형태 (02 13.2): 보통 진화로는 되지 않음 */
  rampage?: boolean;
  passive?: FormPassive;
}
export type EnemyEffect =
  | { op: 'attack'; amount: number; hits?: number }
  | { op: 'shield'; amount: number }
  | { op: 'applyStatus'; status: StatusId; amount: number; target: 'self' | 'player' }
  | { op: 'addCard'; cardId: string; to: 'discard' | 'draw'; count: number };
export interface EnemyMove {
  id: string;
  name: string;
  effects: EnemyEffect[];
}
export interface EnemyPhase {
  untilHpPct?: number;
  onEnter?: string;
  cycle: string[];
}
/** 적 반응의 조건 (02 14.1). 이 목록이 전부 */
export type EnemyCondition =
  { partnerStageAtLeast: Stage } | { alone: true } | { playerHpAtMostPct: number };
/** 조건이 맞으면 순환에 끼어드는 행동 (02 14.1, 전투당 한 번) */
export interface EnemyReaction {
  when: EnemyCondition;
  move: string;
}
export interface EnemyDef {
  id: string;
  name: string;
  tier: 'normal' | 'elite' | 'boss';
  attribute: Attribute;
  maxHp: number;
  moves: EnemyMove[];
  phases: EnemyPhase[];
  /** 반응 목록 (02 14.1). 없으면 빈 목록 */
  reactions?: EnemyReaction[];
}
/**
 * 기세의 수치 (02 17.1). 값이 없는 칸은 하지 않음.
 * 수치는 막마다 [1막, 2막, 3막]. 막이 목록보다 크면 마지막 값.
 */
export interface AffixValues {
  /** 전투 시작에 얻는 힘 */
  strength?: number[];
  /** 최대 HP에 더하는 퍼센트 (20이면 +20%) */
  maxHpPct?: number[];
  /** 자기 행동을 마친 뒤 얻는 실드 */
  afterMoveShield?: number[];
  /** 자기 행동을 마친 뒤 회복하는 HP */
  afterMoveHeal?: number[];
  /** 전투 시작에 플레이어에게 거는 상태 */
  playerStatus?: { status: StatusId; amount: number[] };
  /** 전투 시작에 플레이어 뽑을 더미에 넣는 임시 카드 */
  addCards?: { cardId: string; count: number[] };
}
/** 기세: 바로 적힌 수치는 강적·보스용, normal은 일반 전투용 (02 17.1, 17.5) */
export interface AffixDef extends AffixValues {
  id: string;
  name: string;
  normal: AffixValues;
}
export interface EncounterDef {
  id: string;
  act: number;
  tier: 'easy' | 'normal' | 'elite' | 'boss';
  enemies: string[];
}
export type ChipTrigger =
  'onBattleStart' | 'onFirstTurn' | 'onTurnStart' | 'onEvolve' | 'onCardPlayed';
export interface ChipDef {
  id: string;
  name: string;
  trigger?: ChipTrigger;
  effects?: Effect[];
  /** 테이머 특성용 숨은 칩: 보상·상점에 안 나오고 칩으로 보이지 않음 (02 12.3) */
  hidden?: boolean;
  /** 시작 칩: 판 시작에만 고름 (02 12.7) */
  start?: boolean;
  /** 보스 칩: 막 보스 뒤에만 고름 (02 17.2) */
  boss?: boolean;
  modifiers?: {
    evolveCostDelta?: number;
    /** 기다린 턴 할인에서 한 턴마다 더 깎는 양 (02 3.7) */
    evolveWaitBonus?: number;
    /** 그 턴에 처음 내는 카드의 비용에 더함 (02 12.11) */
    firstCardCostDelta?: number;
    /** 2면 턴 시작에 두 묶음을 뽑아 하나를 고름 (02 13.3) */
    handGroups?: number;
    battleBitsBonus?: number;
    handSizeBonus?: number;
    maxHpBonus?: number;
  };
}
export type RunEffect =
  | { op: 'heal'; amount: number }
  | { op: 'loseHp'; amount: number }
  | { op: 'gainBits'; amount: number }
  | { op: 'addRandomCard'; rarity: Rarity }
  | { op: 'offerCards'; count: number; upgraded?: boolean; rarity?: Rarity }
  | { op: 'addRandomChip' }
  | { op: 'addCard'; cardId: string }
  /** 02 14.2: 최대 HP 바꾸기 (음수 가능) */
  | { op: 'changeMaxHp'; amount: number }
  /** 02 14.2: 덱에서 1장 골라 지우기 / 강화 (선택지 효과의 맨 끝에만) */
  | { op: 'removeCard' }
  | { op: 'upgradeCard' };
export interface EventDef {
  id: string;
  /** 나오는 막 (02 12.1) */
  acts: number[];
  title: string;
  text: string;
  choices: { label: string; effects: RunEffect[] }[];
}
/** 변이 효과 (02 15.1). 이 목록이 전부 */
export type MutationEffect =
  /** 모든 적의 최대 HP (해저드 뒤, 음수 가능) */
  | { op: 'enemyHpPct'; pct: number }
  /** 적의 공격 피해 (3.8의 mult에 곱함) */
  | { op: 'enemyDamagePct'; pct: number }
  /** 시작 최대 HP */
  | { op: 'maxHp'; amount: number }
  /** 시작 비트 */
  | { op: 'startBits'; amount: number }
  /** 상점 가격 (해저드 뒤) */
  | { op: 'shopPricePct'; pct: number }
  /** 전투 보상 카드 고르기 장수 (해저드 뒤, 1 이상) */
  | { op: 'rewardCards'; amount: number }
  /** 칩의 수치 보정처럼 셈 (이 세 가지만) */
  | { op: 'modifiers'; modifiers: MutationModifiers };
export type MutationModifiers = Pick<
  NonNullable<ChipDef['modifiers']>,
  'evolveCostDelta' | 'handSizeBonus' | 'battleBitsBonus'
>;
/** 변이 카드 (02 15.1): 좋은 점과 나쁜 점이 함께 붙음 */
export interface MutationDef {
  id: string;
  name: string;
  good: MutationEffect[];
  bad: MutationEffect[];
}
export interface TamerDef {
  id: TamerId;
  name: string;
  /** 테이머 특성 이름 (02 8절, 12.3) */
  trait: string;
  /** 싸우는 법 한 줄 (02 18절). 파트너 패시브 이름과 함께 보임 */
  style: string;
  line: string;
  maxHp: number;
  startBits: number;
  startMaxStage: Stage;
  startMaxMemory: number;
  startDeck: string[];
  startEffects: RunEffect[];
  startChips: string[];
  /** 도감에만 보이는 유년기 이름 (유년기 I, II 순). 게임 규칙에는 쓰지 않음 */
  babyNames?: string[];
}

// ── 상태 (전부 JSON으로 저장할 수 있어야 함) ──
export interface CardInstance {
  uid: number;
  defId: string;
  upgraded: boolean;
  temp?: boolean;
}
export type Statuses = Record<StatusId, number>;
export interface EnemyState {
  defId: string;
  hp: number;
  maxHp: number;
  shield: number;
  alive: boolean;
  statuses: Statuses;
  accel: number;
  phaseIndex: number;
  cycleIndex: number; // -1: onEnter 행동을 보여 주는 중 (02 3.10.1)
  intentMoveId: string;
  /** 이 전투에서 쓴 반응의 번호 (02 14.1) */
  usedReactions: number[];
  /** 지금 인텐트가 반응으로 고른 것인지 (표시용, 02 14.1) */
  reacting: boolean;
  /** 기세 id (02 17.1). 없으면 기세 없음 */
  affixId?: string;
}

/** 전투 목표의 정의 (02 19.1). 조건은 하나만 */
export interface GoalDef {
  id: string;
  name: string;
  /** 이 턴 수 안에 이김 (막별) */
  maxTurns?: readonly [number, number, number];
  /** HP를 잃지 않고 이김 */
  noHpLoss?: true;
  /** 필살기로 이김 */
  signatureFinish?: true;
}

/** 이번 전투의 목표 */
export interface BattleGoal {
  id: string;
  /** 이미 놓침 */
  failed: boolean;
  /** 필살기 카드를 처리하는 중 */
  bySignature?: true;
}

/** 연계로 이은 장수와 마지막 카드가 공격(공격 카드·필살기)인지 (02 18.3) */
export interface ComboChain {
  length: number;
  attack: boolean;
}

export interface BattleState {
  kind: 'normal' | 'elite' | 'boss';
  encounterId: string;
  hpAtStart: number; // 전투 시작 때의 run.hp (지표용)
  evolveCount: number; // 이번 전투에서 진화한 횟수 (지표용)
  turn: number;
  memory: number;
  stage: Stage;
  shield: number;
  tempHp: number;
  statuses: Statuses;
  evolvedThisTurn: boolean;
  freeEvolve: boolean;
  /** 폭주 진화 중 (02 13.2) */
  rampage: boolean;
  /** 두 사람의 카드: 고를 두 묶음 (고르기 전까지, 02 13.3) */
  handChoice: CardInstance[][] | null;
  /** 이번 턴에 낸 카드 수. 카드를 옮긴 뒤 올림 (02 12.3) */
  cardsPlayedThisTurn: number;
  /** 연계: 이번 턴에 번갈아 이은 장수와 마지막 카드의 종류 (02 18.3). 아직 안 냈으면 없음 */
  chain?: ComboChain;
  /** 전투 목표 (02 19절). 1막, 강적·보스, 옛 저장의 전투에는 없음 */
  goal?: BattleGoal;
  /** 패시브 게이지 (02 18.1). 0이거나 옛 저장이면 없을 수 있음 */
  gauge?: number;
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  exhaustPile: CardInstance[];
  /** 동료 자리 (02 12.6) */
  companions: CardInstance[];
  enemies: EnemyState[];
}
export type NodeType = 'battle' | 'elite' | 'event' | 'shop' | 'rest' | 'treasure' | 'boss';
export interface MapNode {
  id: string;
  row: number;
  col: number;
  type: NodeType;
  next: string[]; // 이어진 다음 칸 id
  encounterId?: string; // battle·elite·boss 칸
  eventId?: string; // event 칸
  affixId?: string; // elite·boss 칸과 2막부터 battle 칸의 기세 (02 17.1, 17.5)
} // 보스 칸은 row 8, col 1 (02 6절)
export interface ActMap {
  nodes: MapNode[];
  bossNodeId: string;
}
export interface RunState {
  tamerId: TamerId;
  act: number;
  hp: number;
  maxHp: number;
  bits: number;
  maxStage: Stage;
  maxMemory: number;
  deck: CardInstance[];
  chips: string[];
  map: ActMap;
  nodeId: string | null; // 지금 있는 칸 (막 시작 전에는 null)
  path: string[]; // 이번 막에서 지나온 칸 id (지금 칸 포함)
  /** 지난 막들에서 지나온 칸 수 (결과 화면 통계, 규칙에 쓰지 않음) */
  pastNodes: number;
  removalsBought: number;
  /** 디지털 해저드 단계 (02 13.6) */
  hazard: number;
  /** 단계별로 고른 형태 특성 (02 12.5) */
  formTraits: Partial<Record<Stage, FormTraitId>>;
  /** 고른 변이 id (없으면 null, 02 15.1) */
  mutation: string | null;
  /** 이번 판에서 들어간 이벤트 id. 다음 막의 지도에서 뺌 (02 24.1) */
  seenEvents: string[];
}
// 플레이어 HP는 run.hp 하나뿐입니다. 전투 중에도 run.hp를 직접 고칩니다.
// 지금 형태는 getForm(tamer.line, battle.stage)로 찾습니다. 전투 밖에서는 성장기입니다.
export interface CardOffer {
  cards: { defId: string; upgraded: boolean }[];
}
export type Pending =
  | { kind: 'reward'; offers: CardOffer[]; afterBoss: boolean } // offers[0]이 지금 고르는 것
  | {
      kind: 'shop';
      cards: { defId: string; price: number; sold: boolean }[];
      chips: { chipId: string; price: number; sold: boolean }[];
      removalUsed: boolean;
    }
  | { kind: 'rest' }
  | { kind: 'event'; eventId: string }
  /** 02 14.2: 이벤트 효과로 덱에서 카드를 고르는 중 (국면은 event) */
  | { kind: 'eventCard'; mode: 'remove' | 'upgrade' }
  | { kind: 'treasure'; chipId: string | null }
  | { kind: 'startChip'; chipIds: string[] }
  /** 변이 고르기 (02 15.1) */
  | { kind: 'mutation'; mutationIds: string[] }
  /** traitStage: 특성을 고를 단계 (고르면 null) */
  | {
      kind: 'actClear';
      traitStage: Stage | null;
      /** 보스 칩 후보 (02 17.2). 고르면 null. 옛 저장에는 없음 */
      bossChipIds?: string[] | null;
    };
export type Phase =
  | 'title'
  | 'startChip'
  | 'mutation'
  | 'map'
  | 'battle'
  | 'reward'
  | 'shop'
  | 'rest'
  | 'event'
  | 'treasure'
  | 'actClear'
  | 'runWon'
  | 'runLost';
export type RngStream = 'map' | 'battle' | 'reward' | 'event' | 'mutation' | 'goal';
/** 판 시작에 받는 해금 정보 (02 13.5) */
export interface Unlocks {
  tamers: TamerId[];
  startChips: string[];
  /** 열린 디지털 해저드 최고 단계 */
  hazard: number;
}

/** 판 밖의 기록 (02 13.5). GameState와 따로 저장 */
export interface Profile {
  version: number;
  runs: Partial<Record<TamerId, { played: number; won: number }>>;
  unlocks: Unlocks;
  codex: { forms: string[]; enemies: string[] };
  /** 달성한 업적 id (02 20절) */
  achievements: string[];
  /** 이번 전투에서 수호와 단련이 발동한 횟수 (02 20.2) */
  battleGuards: number;
  tracking: Tracking;
  /** 고른 꾸미기 id. null은 기본 (02 20.4) */
  cosmetics: Record<CosmeticKind, string | null>;
}

/** 끝난 판의 요약 (02 21절). 화면이 끝난 때를 붙여 저장 */
export interface RunSummary {
  seed: number;
  tamerId: TamerId;
  won: boolean;
  /** 도달한 막 */
  act: number;
  /** 지나온 칸 수 */
  nodes: number;
  hp: number;
  maxHp: number;
  bits: number;
  maxStage: Stage;
  hazard: number;
  mutation: string | null;
  /** 가진 칩 (숨은 칩은 뺌) */
  chips: string[];
  deck: { defId: string; upgraded: boolean }[];
  /** 진 전투의 조우. 이겼거나 전투 밖에서 졌으면 null */
  encounterId: string | null;
}

/** 꾸미기의 종류: 카드 뒷면, 칭호 (02 20.4) */
export type CosmeticKind = 'cardBack' | 'title';

/** 업적을 달성하면 열리는 꾸미기 (02 20.4) */
export interface CosmeticDef {
  id: string;
  kind: CosmeticKind;
  name: string;
  achievementId: string;
}

/** 업적에 필요한 셈 (02 20.2). 처음부터 보지 못한 전투·판은 null */
export interface Tracking {
  /** 이번 전투에서 HP를 잃었는지 */
  battleHurt: boolean | null;
  /** 이번 턴에 쓰러뜨린 적 */
  turnKills: number;
  /** 이번 판에서 해낸 목표, 이긴 강적, 들른 상점, 상점에서 비트를 썼는지 */
  run: { goals: number; elites: number; shops: number; shopSpent: boolean } | null;
}

/** 업적의 조건 (02 20.2) */
export type AchievementCondition =
  | { kind: 'win'; tamerId: TamerId }
  /** 열기 */
  | { kind: 'heat'; tamerId: TamerId; value: number }
  /** 한 턴의 연계 장수 */
  | { kind: 'chain'; tamerId: TamerId; value: number }
  /** 행동이 끝났을 때의 실드 */
  | { kind: 'shield'; tamerId: TamerId; value: number }
  /** 약점인 적에게 hit 하나의 피해 */
  | { kind: 'weakHit'; tamerId: TamerId; value: number }
  /** 빚이 debt 이상일 때 hit 하나의 피해 */
  | { kind: 'debtHit'; tamerId: TamerId; value: number; debt: number }
  /** 한 전투에서 수호와 단련이 발동한 횟수 */
  | { kind: 'guards'; tamerId: TamerId; value: number }
  | { kind: 'hazard'; level: number }
  | { kind: 'codex'; list: 'forms' | 'enemies' }
  /** 보스를 이 턴 안에 */
  | { kind: 'bossTurns'; turns: number }
  /** 그 막의 강적·보스를 HP를 잃지 않고 */
  | {
      kind: 'unhurt';
      battle: 'elite' | 'boss';
      act: number;
      /** 이 테이머는 이 턴 안에 이겨야 함 (너무 쉬운 테이머만) */
      turnLimit?: { tamerId: TamerId; turns: number };
    }
  /** 한 판에서 해낸 전투 목표 */
  | { kind: 'runGoals'; count: number }
  /** 한 턴에 쓰러뜨린 적 */
  | { kind: 'turnKills'; count: number }
  /** 이 장수 이하의 덱으로 판을 이김 */
  | { kind: 'smallDeck'; max: number }
  /** 상점에 들르고도 비트를 쓰지 않고 판을 이김 */
  | { kind: 'shopNoSpend' }
  /** 강적을 이만큼 이기고 판을 이김 */
  | { kind: 'runElites'; count: number }
  /** 변이를 고르고 판을 이김 */
  | { kind: 'mutantWin' };

export interface AchievementDef {
  id: string;
  name: string;
  condition: AchievementCondition;
}

export interface GameState {
  version: number; // 저장 형식 버전
  seed: number;
  unlocks: Unlocks;
  rng: Record<RngStream, number>;
  phase: Phase;
  run: RunState | null;
  battle: BattleState | null;
  pending: Pending | null;
  nextUid: number; // 다음 CardInstance uid
}

// ── 행동 ──
export type Action =
  | { type: 'startRun'; tamerId: TamerId; hazard?: number }
  | { type: 'chooseNode'; nodeId: string }
  | { type: 'playCard'; cardUid: number; targetIndex?: number }
  | { type: 'evolve' }
  | { type: 'endTurn' }
  | { type: 'pickCard'; index: number }
  | { type: 'skipCards' }
  | { type: 'shopBuyCard'; index: number }
  | { type: 'shopBuyChip'; index: number }
  | { type: 'shopRemoveCard'; cardUid: number }
  | { type: 'restHeal' }
  | { type: 'restUpgrade'; cardUid: number }
  | { type: 'eventPickCard'; cardUid: number }
  | { type: 'eventChoose'; index: number }
  | { type: 'proceed' }
  | { type: 'chooseStartChip'; index: number }
  | { type: 'chooseMutation'; index: number }
  | { type: 'skipMutation' }
  | { type: 'chooseFormTrait'; index: number }
  | { type: 'chooseBossChip'; index: number }
  | { type: 'rampage' }
  | { type: 'chooseHandGroup'; index: number };

// ── 일어난 일 목록 (03 4.1) ──
export type Who = 'player' | number; // number: 적의 위치(index)
export type GameEvent =
  | { type: 'phaseChanged'; phase: Phase }
  | { type: 'nodeEntered'; nodeId: string; nodeType: NodeType }
  | { type: 'chipTriggered'; chipId: string }
  | { type: 'battleStarted'; encounterId: string }
  | { type: 'turnStarted'; turn: number }
  | { type: 'deckShuffled' }
  | { type: 'cardDrawn'; cardUid: number }
  | { type: 'cardPlayed'; cardUid: number; targetIndex?: number }
  | {
      type: 'cardMoved';
      cardUid: number;
      to: 'hand' | 'draw' | 'discard' | 'exhaust' | 'removed' | 'companion';
    }
  | { type: 'companionTriggered'; cardUid: number }
  | { type: 'handGroupsDrawn'; groups: number[][] }
  | { type: 'handGroupChosen'; index: number }
  | { type: 'formTraitChosen'; stage: Stage; traitId: FormTraitId }
  | { type: 'cardCreated'; cardUid: number; defId: string; to: 'hand' | 'draw' | 'discard' }
  | { type: 'memoryChanged'; memory: number }
  | {
      type: 'damage';
      source: Who;
      target: Who;
      amount: number;
      blocked: number;
      tempHpLost: number;
      hpLost: number;
      attrMult: number;
      /** 여우불 피해 (02 18.3). 카드 예상 피해에 넣지 않음 */
      foxfire?: true;
    }
  | { type: 'gaugeChanged'; gauge: number }
  /** 연계로 이은 장수가 바뀜 (02 18.3) */
  | { type: 'chainChanged'; chain: ComboChain }
  | { type: 'passiveTriggered'; formId: string }
  | { type: 'hpLost'; amount: number } // loseHp
  | { type: 'maxHpChanged'; maxHp: number; hp: number } // 02 14.2 changeMaxHp
  | { type: 'healed'; amount: number }
  /** 기세 재생으로 적이 회복 (02 17.1) */
  | { type: 'enemyHealed'; enemyIndex: number; amount: number }
  | { type: 'shieldGained'; target: Who; amount: number }
  | { type: 'statusApplied'; target: Who; status: StatusId; amount: number }
  | { type: 'accelChanged'; enemyIndex: number; accel: number } // 얻었을 때와 0이 됐을 때
  /** 턴이 지나 실드·약화·취약이 줄었을 때, 줄어든 뒤의 값 (02 3.3의 2번, 3.10) */
  | { type: 'decayed'; target: Who; shield: number; weak: number; vulnerable: number }
  | {
      type: 'evolved';
      from: Stage;
      to: Stage;
      cost: number;
      tempHpGained: number;
      /** 된 형태 (폭주면 폭주 형태) */
      formId: string;
    }
  | { type: 'enemyPhaseChanged'; enemyIndex: number; phaseIndex: number }
  | { type: 'enemyMoved'; enemyIndex: number; moveId: string }
  /** reaction: 반응으로 고른 인텐트 (02 14.1) */
  | { type: 'enemyIntent'; enemyIndex: number; moveId: string; reaction?: true }
  | { type: 'enemyDied'; enemyIndex: number }
  | {
      type: 'battleEnded';
      won: boolean;
      kind: 'normal' | 'elite' | 'boss';
      encounterId: string;
      turns: number;
      hpBefore: number;
      hpAfter: number;
      evolveCount: number;
    }
  /** 전투 목표 (02 19.2) */
  | { type: 'goalFailed'; goalId: string }
  | { type: 'goalEnded'; goalId: string; achieved: boolean; bits: number }
  | { type: 'turnEnded'; turn: number; memory: number } // 플레이어 턴 끝. memory < 0이면 당겨쓴 턴
  | { type: 'bitsChanged'; bits: number }
  | { type: 'cardGained'; cardUid: number; defId: string }
  | { type: 'cardUpgraded'; cardUid: number }
  | { type: 'chipGained'; chipId: string }
  /** 02 15.1: 고른 변이 (건너뛰면 null) */
  | { type: 'mutationChosen'; mutationId: string | null }
  | { type: 'stageUnlocked'; stage: Stage }
  | { type: 'runEnded'; won: boolean };
