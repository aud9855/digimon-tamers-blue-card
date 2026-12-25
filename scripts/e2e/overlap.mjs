// 자동 확인: 모든 조우를 손패 한 줄·두 줄로 띄워, 적 칸이 파트너 판·진화 버튼·게이지를 덮지 않고
// 턴 끝 버튼이 화면 안에 있는지 봄. battle.mjs가 높이마다 부름

/** 화면 안에서 도는 검사. 겹친 곳의 목록을 돌려줌 */
const CHECK = `(async () => {
  const { useGame } = await import('/src/ui/store.ts');
  const { getEnemy } = await import('/src/data/index.ts');
  const { encounters } = await import('/src/data/encounters.ts');
  const { createEnemy } = await import('/src/core/battle/enemy.ts');
  const { stopBattleIntro } = await import('/src/ui/battleIntro.ts');
  const base = structuredClone(useGame.getState().state);
  // 두 묶음 중 하나를 고르는 테이머는 고른 뒤의 화면으로
  const pool = [...base.battle.hand, ...base.battle.drawPile, ...(base.battle.handChoice ?? []).flat()];
  base.battle.handChoice = null;
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const rect = (s) => document.querySelector(s)?.getBoundingClientRect();
  const bad = [];
  let turn = 100;
  let seen = 0;
  for (const enc of encounters) {
    const kind = enc.enemies.some((id) => getEnemy(id).tier === 'boss') ? 'boss' : 'normal';
    for (const cards of [5, 8]) {
      const state = structuredClone(base);
      const b = state.battle;
      b.kind = kind;
      b.encounterId = enc.id;
      b.turn = turn++; // 손패 칸의 줄 수를 새로 정하게
      // 가장 빽빽한 경우: 기세, 두 줄이 되는 목표, 상태 셋
      state.run.act = 2;
      b.goal = kind === 'normal' ? { id: 'unhurt', failed: false } : undefined;
      b.enemies = enc.enemies.map((id) => {
        const e = createEnemy(id);
        return { ...e, affixId: 'hex', accel: 1, shield: 12, statuses: { ...e.statuses, weak: 2, vulnerable: 2 } };
      });
      b.hand = Array.from({ length: cards }, (_, i) => ({ ...pool[i % pool.length], uid: 9000 + i }));
      useGame.setState({ state, playback: null });
      stopBattleIntro();
      await frame();
      await frame();
      seen++;
      const hits = [];
      const parts = {
        '파트너 판': rect('[data-testid="partner-info"]'),
        '진화 버튼': rect('[data-testid="evolve"]'),
        게이지: rect('[data-testid="gauge"]'),
      };
      for (const el of document.querySelectorAll('button[data-enemy-index]')) {
        const boxes = [el, ...el.querySelectorAll('*')].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 0);
        for (const [name, p] of Object.entries(parts)) {
          if (!p) continue;
          const over = Math.max(0, ...boxes.filter((e) => e.left < p.right && p.left < e.right && e.top < p.bottom).map((e) => e.bottom - p.top));
          if (over > 0.5) hits.push(name + ' ' + Math.round(over) + 'px');
        }
      }
      const end = rect('[data-testid="end-turn"]');
      if (end.bottom > window.innerHeight) hits.push('턴 끝 버튼이 화면 밖');
      if (document.documentElement.scrollWidth > window.innerWidth) hits.push('가로로 넘침');
      if (hits.length > 0) bad.push(enc.id + ' (적 ' + enc.enemies.length + ', 손패 ' + cards + '): ' + [...new Set(hits)].join(', '));
    }
  }
  return { seen, bad };
})()`;

/** 전투 화면이 떠 있을 때 부름 */
export async function checkOverlap(browser) {
  const result = await browser.eval(CHECK);
  if (result.seen === 0) throw new Error('겹침 검사: 띄운 전투가 없음');
  return result;
}
