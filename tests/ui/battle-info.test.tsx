// 전투 정보 창과 도감 상세
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { describeIntentDetail } from '../../src/core/index';
import { getCard, getEnemies, getEnemy, getForms } from '../../src/data/index';
import { BattleInfo } from '../../src/ui/components/BattleInfo';
import { CodexContent, EnemyDetail, FormDetail } from '../../src/ui/components/Codex';
import { LONG_PRESS_MS } from '../../src/ui/input/drag';
import { isTap } from '../../src/ui/input/press';
import { BattleView } from '../../src/ui/screens/BattleScreen';
import { makeBattle } from '../helpers/battle';

const html = (el: React.ReactElement) => renderToStaticMarkup(el).replaceAll('<!-- -->', '');

describe('전투 정보 창', () => {
  it('적: 지금 보여 준 행동만 알려 주고 다른 행동 이름은 적지 않는다', () => {
    for (const def of getEnemies()) {
      for (const move of def.moves) {
        const state = makeBattle({
          enemies: [def.id],
          enemyOverrides: [{ intentMoveId: move.id }],
          hp: 900,
          maxHp: 900,
        });
        const out = html(<BattleInfo state={state} target={{ kind: 'enemy', index: 0 }} />);
        expect(out).toContain(`>${move.name}</b> ${describeIntentDetail(state, 0).text}`);
        for (const other of def.moves) {
          if (other.id !== move.id) expect(out).not.toContain(`>${other.name}</b>`);
        }
      }
    }
  });

  it('적: 기세가 있으면 이름과 그 막의 설명 (02 17.1)', () => {
    const state = makeBattle({
      enemies: ['musyamon'],
      act: 2,
      enemyOverrides: [{ affixId: 'fury' }],
      kind: 'elite',
    });
    const out = html(<BattleInfo state={state} target={{ kind: 'enemy', index: 0 }} />);
    expect(out).toContain('>분노</b> 전투 시작에 힘 +3.');
    const plain = makeBattle({ enemies: ['musyamon'] });
    expect(html(<BattleInfo state={plain} target={{ kind: 'enemy', index: 0 }} />)).not.toContain(
      'info-affix',
    );
  });

  it('적: 반응과 걸린 상태의 뜻', () => {
    const state = makeBattle({
      enemies: ['musyamon'],
      enemyOverrides: [
        {
          intentMoveId: 'one_strike',
          reacting: true,
          shield: 5,
          accel: 1,
          statuses: { strength: 2, weak: 0, vulnerable: 1 },
        },
      ],
    });
    const out = html(<BattleInfo state={state} target={{ kind: 'enemy', index: 0 }} />);
    for (const text of ['끼어든 행동', '힘 2', '취약 1', '가속 1', '실드 5']) {
      expect(out).toContain(text);
    }
    expect(out).not.toContain('약화');
  });

  it('파트너와 동료', () => {
    const state = makeBattle({
      enemies: ['goblimon'],
      stage: 'ultimate',
      shield: 4,
      tempHp: 3,
      companions: ['juri'],
    });
    const partner = html(<BattleInfo state={state} target={{ kind: 'partner' }} />);
    for (const text of [
      '메가로그라우몬',
      '완전체',
      '+1',
      '패시브: 과열',
      '열기 1마다',
      '실드 4',
      '임시 HP 3',
    ]) {
      expect(partner).toContain(text);
    }
    const companions = html(<BattleInfo state={state} target={{ kind: 'companions' }} />);
    expect(companions).toContain(getCard('juri').name);
    expect(companions).toContain('동료:');
  });

  it('매트릭스 에볼루션 중에는 동료 효과가 꺼졌다고 적는다 (02 13.1)', () => {
    const mega = makeBattle({ enemies: ['goblimon'], stage: 'mega', companions: ['juri'] });
    const target = { kind: 'companions' } as const;
    expect(html(<BattleInfo state={mega} target={target} />)).toContain('동료 효과가 꺼져');
    const rampage = { ...mega, battle: { ...mega.battle!, rampage: true } };
    expect(html(<BattleInfo state={rampage} target={target} />)).not.toContain('동료 효과가 꺼져');
  });

  it('쓰러진 적이나 전투 밖이어도 깨지지 않는다', () => {
    const dead = makeBattle({ enemies: ['goblimon'], enemyOverrides: [{ alive: false, hp: 0 }] });
    const target = { kind: 'enemy', index: 0 } as const;
    expect(html(<BattleInfo state={dead} target={target} />)).toContain('볼 것이 없습니다');
    expect(html(<BattleInfo state={{ ...dead, battle: null }} target={target} />)).toContain(
      '볼 것이 없습니다',
    );
  });

  it('전투 화면의 적·파트너·동료를 누를 수 있다', () => {
    const state = makeBattle({ enemies: ['goblimon'], companions: ['juri'] });
    const out = html(<BattleView state={state} onOpenInfo={() => {}} />);
    for (const tag of ['data-enemy-index="0"', 'partner-info', 'data-testid="companions"']) {
      const button = out.match(new RegExp(`<button[^>]*${tag}[^>]*>`))?.[0];
      expect(button, tag).toBeDefined();
      expect(button).not.toContain('disabled=""');
    }
  });
});

describe('적 칸의 짧은 누르기 판정', () => {
  const click = (timeStamp: number, detail = 1) => ({ timeStamp, detail });
  it('짧게 누른 것과 키보드만 짧은 누르기다', () => {
    expect(isTap(click(1100), 1000)).toBe(true);
    expect(isTap(click(1100, 0), null)).toBe(true);
  });
  it('오래 누른 것과 누르기 시작을 못 본 것은 아니다', () => {
    expect(isTap(click(1000 + LONG_PRESS_MS), 1000)).toBe(false);
    expect(isTap(click(1100), null)).toBe(false);
  });
});

describe('도감 상세', () => {
  it('지금 싸우는 적의 행동 목록은 숨긴다', () => {
    for (const enemy of getEnemies()) {
      const out = html(<EnemyDetail enemy={enemy} fighting />);
      expect(out).toContain(enemy.name);
      expect(out).not.toContain('data-codex-move');
    }
  });

  it('적의 모든 행동과 형태의 수치가 나온다', () => {
    for (const enemy of getEnemies()) {
      const out = html(<EnemyDetail enemy={enemy} />);
      expect(out).toContain(`HP ${enemy.maxHp}`);
      for (const move of enemy.moves) expect(out).toContain(move.name);
    }
    for (const form of getForms()) {
      const out = html(<FormDetail form={form} />);
      expect(out).toContain(`+${form.power}`);
      if (form.signatureCardId) expect(out).toContain(getCard(form.signatureCardId).name);
    }
  });

  it('안 만난 적은 ???이고 누를 수 없다', () => {
    const out = html(<CodexContent />);
    const button = out.match(/<button[^>]*data-codex-enemy="goblimon"[^>]*>/)?.[0];
    expect(button).toContain('disabled=""');
    expect(out).not.toContain(getEnemy('goblimon').name);
  });
});
