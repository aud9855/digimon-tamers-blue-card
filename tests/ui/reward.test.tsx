import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { describeChip, type GameEvent, type GameState } from '../../src/core/index';
import { getCard, getChip } from '../../src/data/index';
import { botAction, botBattleState, botRunState } from '../../src/ui/debug';
import { gainsFrom, NO_GAINS, signed } from '../../src/ui/gains';
import { RewardView } from '../../src/ui/screens/RewardScreen';
import { useGame } from '../../src/ui/store';

const html = (state: GameState, gains = useGame.getState().gains) =>
  renderToStaticMarkup(
    <RewardView state={state} gains={gains} onPick={() => {}} onSkip={() => {}} />,
  ).replaceAll('<!-- -->', '');

type Ended = Extract<GameEvent, { type: 'battleEnded' }>;

/** 봇으로 진행하다가 그 종류의 전투를 이기고 보상에 들어간 순간에서 멈춤. 그 행동 전 상태를 돌려줌 */
function playToReward(kind: Ended['kind']): { before: GameState; ended: Ended } {
  for (let seed = 1; seed <= 20; seed++) {
    useGame.getState().newGame(seed);
    for (let i = 0; i < 3000; i++) {
      const before = useGame.getState().state;
      const action = botAction(before);
      if (!action) break;
      useGame.getState().dispatch(action);
      const { state, lastEvents } = useGame.getState();
      const ended = lastEvents.find((e): e is Ended => e.type === 'battleEnded');
      if (ended?.won && ended.kind === kind && state.phase === 'reward') return { before, ended };
    }
  }
  throw new Error(`${kind} 보상에 가지 못함`);
}

beforeEach(() => {
  useGame.getState().newGame(1);
  useGame.getState().setSpeed('off');
});

describe('보상 화면: 얻은 것', () => {
  it.each(['normal', 'elite', 'boss'] as const)('%s 전투 뒤 비트·턴·HP가 실제와 같다', (kind) => {
    const { before, ended } = playToReward(kind);
    const { state, gains } = useGame.getState();
    const change = state.run!.bits - before.run!.bits;
    expect(change).toBeGreaterThan(0);
    expect(gains.bits).toEqual({ change, total: state.run!.bits });
    expect(gains.battle).toMatchObject({
      turns: ended.turns,
      hpChange: ended.hpAfter - ended.hpBefore,
    });
    const out = html(state);
    expect(out).toContain('승리!');
    expect(out).toContain(`+${change} 비트`);
    expect(out).toContain(`(지금 ${state.run!.bits})`);
    expect(out).toContain(`${ended.turns}턴`);
  });

  it('강적에게서 받은 칩은 모두 이름과 효과가 함께 보인다', () => {
    const { before } = playToReward('elite');
    const { state, gains } = useGame.getState();
    const added = state.run!.chips.filter((id) => !before.run!.chips.includes(id));
    expect(added.length).toBe(2);
    expect(gains.chips).toEqual(added);
    const out = html(state);
    for (const id of added) {
      expect(out).toContain(getChip(id).name);
      expect(out).toContain(describeChip(id));
    }
  });

  it('저장에서 이어 해 지난 일이 없어도 카드와 건너뛰기가 보인다', () => {
    const state = botRunState(1, 40, 'reward');
    expect(state.phase).toBe('reward');
    const out = html(state, NO_GAINS);
    expect(out).toContain('카드 고르기');
    expect(out).toContain('data-offer-index="0"');
    expect(out).toContain('건너뛰기');
    expect(out).not.toContain('승리!');
    expect(out).not.toContain('gain-bits');
  });

  it('다음 행동을 하거나 새 판을 열면 지난 전투에서 얻은 것이 남지 않는다', () => {
    playToReward('elite');
    useGame.getState().dispatch({ type: 'skipCards' });
    expect(useGame.getState().gains).toEqual(NO_GAINS);
    playToReward('normal');
    useGame.getState().newGame(3);
    expect(useGame.getState().gains).toEqual(NO_GAINS);
  });
});

describe('gainsFrom', () => {
  const before = botBattleState(1, 0);
  const ended: GameEvent = {
    type: 'battleEnded',
    won: true,
    kind: 'elite',
    encounterId: 'x',
    turns: 3,
    hpBefore: 50,
    hpAfter: 50,
    evolveCount: 0,
  };
  const bits = before.run!.bits;

  it('한 행동에 비트를 두 번 얻으면 합쳐서 적는다', () => {
    const gains = gainsFrom(before, [
      ended,
      { type: 'bitsChanged', bits: bits + 30 },
      { type: 'bitsChanged', bits: bits + 80 },
    ]);
    expect(gains.bits).toEqual({ change: 80, total: bits + 80 });
    expect(gains.battle?.hpChange).toBe(0);
  });

  it('전투 목표의 결과를 보상 화면에 보여 준다', () => {
    const state = botRunState(1, 40, 'reward');
    const goal = (achieved: boolean) =>
      gainsFrom(before, [
        ended,
        { type: 'goalEnded', goalId: 'unhurt', achieved, bits: achieved ? 7 : 0 },
      ]);
    expect(html(state, goal(true))).toContain('목표 달성!');
    expect(html(state, goal(true))).toContain('+7 비트 포함');
    expect(html(state, goal(false))).toContain('목표 놓침');
    expect(html(state, gainsFrom(before, [ended]))).not.toContain('gain-goal');
  });

  it('비트가 줄면(변이) 얻었다고 하지 않고 빼기로 적는다', () => {
    const run = { ...before.run!, bits: 50 };
    const gains = gainsFrom({ ...before, run }, [{ type: 'bitsChanged', bits: 35 }]);
    expect(gains.bits).toEqual({ change: -15, total: 35 });
    expect(signed(-15)).toBe('−15');
  });

  it('이긴 순간의 형태: 마지막 행동에서 진화했으면 그 형태', () => {
    const same = gainsFrom(before, [ended]).battle!.formId;
    const evolved: GameEvent = {
      type: 'evolved',
      from: 'rookie',
      to: 'champion',
      cost: 1,
      tempHpGained: 0,
      formId: 'growlmon',
    };
    expect(same).not.toBe('growlmon');
    expect(gainsFrom(before, [evolved, ended]).battle!.formId).toBe('growlmon');
  });

  it('진 전투는 이긴 것으로 보지 않고, 저주 카드만 따로 알린다', () => {
    expect(gainsFrom(before, [{ ...ended, won: false }]).battle).toBeNull();
    const gains = gainsFrom(before, [
      { type: 'cardGained', cardUid: 900, defId: 'strike' },
      { type: 'cardGained', cardUid: 901, defId: 'rampage_scar' },
    ]);
    expect(getCard('rampage_scar').type).toBe('curse');
    expect(gains.curses).toEqual(['rampage_scar']);
  });
});
