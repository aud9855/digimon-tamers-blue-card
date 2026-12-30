// 자동 확인(화면 안에서 도는 부분): 모든 카드를 크기마다 그려 이름과 설명이 "…"로 잘리지 않는지 봄.
// battle.mjs가 개발 서버를 거쳐 불러옴
import { createRoot } from 'react-dom/client';
import type { GameState } from '../../src/core/index';
import { getCards } from '../../src/data/index';
import { CardView, type CardViewProps } from '../../src/ui/components/CardView';

/** 360px 화면에서 카드 한 장의 너비. 손패는 두 묶음 고르기의 좁은 칸으로 */
const WIDTHS = { hand: 60, list: 76, offer: 100 } as const;
/** 휴대폰 글꼴이 이 컴퓨터보다 조금 넓어도 들어가게 두는 여유 */
const SLACK = '0.04em';
/** 이름은 두 줄까지 (px) */
const MAX_NAME_HEIGHT = 30;

export async function checkCardFit(state: GameState): Promise<{ seen: number; bad: string[] }> {
  // 숫자가 두 자리·세 자리로 커진 때도 봄
  const strong = structuredClone(state);
  strong.battle!.statuses.strength = 95;
  const cases: { key: string; width: number; props: CardViewProps }[] = [];
  for (const size of ['hand', 'list', 'offer'] as const) {
    for (const shown of size === 'hand' ? [state, strong] : [undefined]) {
      for (const card of getCards()) {
        for (const upgraded of [false, true]) {
          cases.push({
            key: `${size} ${card.name}${upgraded ? '+' : ''}${shown === strong ? ' (힘 95)' : ''}`,
            width: WIDTHS[size],
            props: { defId: card.id, upgraded, size, state: shown, still: true },
          });
        }
      }
    }
  }
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;inset:0;overflow:hidden;letter-spacing:${SLACK}`;
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    cases.map((c) => (
      <div key={c.key} style={{ width: c.width }}>
        <CardView {...c.props} />
      </div>
    )),
  );
  while (host.childElementCount < cases.length) await new Promise(requestAnimationFrame);
  await document.fonts.ready;

  const bad: string[] = [];
  cases.forEach((c, i) => {
    const el = host.children[i]!;
    const name = el.querySelector('.tcg-name')!;
    const nameText = el.querySelector('.tcg-name-text')!;
    const box = el.querySelector('.tcg-text')!;
    const text = el.querySelector('.tcg-text-body')!;
    if (
      nameText.scrollWidth > nameText.clientWidth ||
      name.scrollWidth > name.clientWidth ||
      name.scrollHeight > name.clientHeight ||
      name.clientHeight > MAX_NAME_HEIGHT
    ) {
      bad.push(`${c.key}: 이름`);
    }
    // 두 줄 이름에서 "+"만 다음 줄로 떨어지지 않는지: 이름의 마지막 글자와 같은 줄이어야 함
    const plus = el.querySelector('.tcg-plus');
    const letters = nameText.firstChild;
    if (plus && letters) {
      const last = document.createRange();
      last.setStart(letters, letters.textContent!.length - 1);
      last.setEnd(letters, letters.textContent!.length);
      const gap = plus.getBoundingClientRect().top - last.getBoundingClientRect().top;
      if (Math.abs(gap) > 3) bad.push(`${c.key}: "+"가 이름과 다른 줄`);
    }
    if (text.scrollHeight > Math.min(text.clientHeight, box.clientHeight) + 1) {
      bad.push(`${c.key}: 설명 "${text.textContent}"`);
    }
  });
  root.unmount();
  host.remove();
  return { seen: cases.length, bad };
}
