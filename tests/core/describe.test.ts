import { describe, expect, it } from 'vitest';
import { andParticle, describeCard } from '../../src/core/describe';
import { getCards } from '../../src/data/index';

describe('설명 글의 말 다듬기 (03 5.3)', () => {
  it('와/과: 받침 있으면 과, 없으면 와. 숫자는 읽는 소리로', () => {
    expect(andParticle('실드 8')).toBe('과'); // 팔
    expect(andParticle('실드 12')).toBe('와'); // 이
    expect(andParticle('메모리 +2')).toBe('와');
    expect(andParticle('피해 6')).toBe('과'); // 육
    expect(andParticle('카드 1장 뽑기')).toBe('와');
    expect(andParticle('힘 +3')).toBe('과'); // 삼
    expect(andParticle('소멸')).toBe('과');
  });

  it("'아니면'이 없는 조건은 앞 효과에 '더'함 (02 9절 돌려차기)", () => {
    expect(describeCard('roundhouse', false)).toContain('냈으면 피해 6 더');
    expect(describeCard('fox_leaf', true)).toContain('냈으면 실드 6 더');
  });

  it("'아니면'이 있는 조건에는 '더'를 붙이지 않음", () => {
    const text = describeCard('rock_breaker', false);
    expect(text).toContain('아니면');
    expect(text).not.toContain('더');
  });

  it('작은 카드용 짧은 글: 뜻은 그대로, 말만 줄임', () => {
    const brief = (id: string) => describeCard(id, false, { brief: true });
    expect(brief('rock_breaker')).toBe('성숙기부터 피해 10, 아니면 피해 6.');
    // 어느 쪽이든 받는 효과는 한 번만
    expect(brief('evo_resonance')).toBe('1장 뽑기. 성숙기부터 메모리 +2 더.');
    // 숫자가 다르면 합치지 않음
    expect(brief('roundhouse')).toBe('피해 6. 2장 낸 뒤면 피해 6 더.');
  });

  it('짧은 글은 전투 밖이면 비례 글을 남기고, 긴 글보다 길지 않음', () => {
    expect(describeCard('exhaust_flame', false, { brief: true })).toContain('열기 1마다');
    for (const card of getCards()) {
      for (const upgraded of [false, true]) {
        const brief = describeCard(card.id, upgraded, { brief: true });
        const full = describeCard(card.id, upgraded);
        expect(brief.length, card.id).toBeGreaterThan(0);
        expect(brief.length, card.id).toBeLessThanOrEqual(full.length);
        // 숫자를 빠뜨리지 않음 (겹치는 효과를 한 번만 쓰는 것과 조건의 말은 빼고)
        const digits = (t: string) => new Set(t.match(/\d+/g) ?? []);
        for (const n of digits(brief)) expect(digits(full).has(n), `${card.id} ${n}`).toBe(true);
        for (const n of digits(full)) expect(digits(brief).has(n), `${card.id} ${n}`).toBe(true);
      }
    }
  });
});
