// 기록 코드와 가져오기 (02 22절)
import { beforeEach, describe, expect, it } from 'vitest';
import { createProfile, type Profile } from '../../src/core/index';
import { constants } from '../../src/data/index';
import { mergeHistory, type HistoryEntry } from '../../src/ui/history';
import { useGame } from '../../src/ui/store';
import { decodeRecords, encodeRecords, type Records } from '../../src/ui/transfer';

const entry = (endedAt: number): HistoryEntry => ({
  seed: endedAt,
  tamerId: 'takato',
  won: true,
  act: 3,
  nodes: 30,
  hp: 10,
  maxHp: 80,
  bits: 5,
  maxStage: 'mega',
  hazard: 0,
  mutation: null,
  chips: [],
  deck: Array.from({ length: 25 }, (_, i) => ({
    defId: i % 2 ? 'strike' : 'guard',
    upgraded: i % 3 === 0,
  })),
  encounterId: null,
  endedAt,
});
const PROFILE: Profile = {
  ...createProfile(),
  runs: { takato: { played: 4, won: 1 } },
  achievements: ['win_takato'],
};
const RECORDS: Records = { profile: PROFILE, history: [entry(2000), entry(1000)], daily: [] };

describe('기록 코드', () => {
  it('글자로 바꿨다 되돌려도 같다', async () => {
    const code = await encodeRecords(RECORDS);
    expect(code).toMatch(/^BLUECARD1\.[\w-]+$/);
    expect(await decodeRecords(code)).toEqual(RECORDS);
  });

  it('줄이 바뀌거나 앞뒤에 공백이 붙어도 읽는다', async () => {
    const code = await encodeRecords(RECORDS);
    expect(await decodeRecords(`\n ${code.replace(/(.{40})/g, '$1\n')} \n`)).toEqual(RECORDS);
    expect(await decodeRecords(`내 기록: ${code}`)).toEqual(RECORDS);
  });

  it('코드가 아니거나, 잘렸거나, 바뀌었거나, 버전이 다르면 이유를 알려 준다', async () => {
    const code = await encodeRecords(RECORDS);
    expect(await decodeRecords('안녕하세요')).toBe('notCode');
    expect(await decodeRecords(code.slice(0, -30))).toBe('broken');
    const at = code.length - 40;
    const changed = code.slice(0, at) + (code[at] === 'A' ? 'B' : 'A') + code.slice(at + 1);
    expect(await decodeRecords(changed)).toBe('broken');
    expect(await decodeRecords(code.replace('BLUECARD1', 'BLUECARD2'))).toBe('version');
    const later = { ...RECORDS, profile: { ...PROFILE, version: 99 } };
    expect(await decodeRecords(await encodeRecords(later))).toBe('version');
    expect(await decodeRecords(await encodeRecords({} as Records))).toBe('broken');
  });
});

describe('가져오기', () => {
  const game = () => useGame.getState();
  beforeEach(() => {
    useGame.setState({ history: [], profile: createProfile(), newAchievements: [] });
    game().newGame(1);
    game().setSpeed('off');
  });

  it('판 기록: 같은 판은 하나만, 새것부터 정한 수까지', () => {
    const mine = [entry(3000), entry(1000)];
    const merged = mergeHistory(mine, [entry(2000), entry(1000)]);
    expect(merged.map((e) => e.endedAt)).toEqual([3000, 2000, 1000]);
    const many = Array.from({ length: constants.RUN_HISTORY_MAX }, (_, i) => entry(9000 - i));
    expect(mergeHistory(mine, many)).toEqual(many);
  });

  it('제목 화면: 새로 열린 것을 바로 고를 수 있고, 다시 가져오면 그대로다', () => {
    const lines = game().importRecords(RECORDS);
    expect(lines[0]).toBe('합쳤습니다.');
    expect(lines[1]).toContain('판 기록 2개');
    expect(game().state).toMatchObject({ phase: 'title', seed: 1 });
    expect(game().state.unlocks.tamers).toContain('ai_mako');
    expect(game().newAchievements).toEqual([]);
    const { profile, history } = game();
    expect(game().importRecords(RECORDS)).toEqual(['이미 모두 들어 있는 기록입니다.']);
    expect(game().profile).toEqual(profile);
    expect(game().history).toEqual(history);
  });

  it('하던 판은 건드리지 않는다', () => {
    game().dispatch({ type: 'startRun', tamerId: 'rika' });
    const before = game().state;
    game().importRecords(RECORDS);
    expect(game().state).toBe(before);
    expect(game().history).toHaveLength(2);
  });
});
