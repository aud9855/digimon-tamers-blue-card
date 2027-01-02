// 휴대폰 크기 확인 (03 9.2): 실제로 쓰는 두 휴대폰의 화면 크기에서, 아래에 내용이 더 있는데 티가 나지 않는 곳이 없는지.
// 작은 화면(battle.mjs)에서는 보이던 잘린 줄이 큰 화면에서는 줄 사이에서 깔끔하게 잘려 다 본 것처럼 보일 수 있습니다.
// 봇으로 테이머마다 한 판을 돌려 나온 화면, 이벤트 전부, 창 전부, 카드 고르기 창을 봅니다.
// 실행: npm run e2e (battle.mjs와 함께), 이것만은 node scripts/upper-drive.mjs scripts/e2e/phone.mjs
import { createServer } from 'vite';
import { launchBrowser, sleep } from './browser.mjs';

// 상태 표시줄과 아래 단추를 뺀, 게임이 쓸 수 있는 크기 (CSS px)
const PHONES = [
  { name: 'S22 Ultra', width: 384, height: 749 },
  { name: 'S26 Ultra', width: 411, height: 834 },
];
const SETTLE_MS = 450;
const PANELS = ['settings', 'guide', 'info', 'codex', 'achievements', 'history', 'transfer'];

function fail(message) {
  console.error(`실패: ${message}`);
  process.exitCode = 1;
}

// 페이지 안에서 쓰는 도구. __check: 지금 화면의 문제 글 (없으면 '')
const SETUP = `(async () => {
  const { useGame } = await import('/src/ui/store.ts');
  const core = await import('/src/core/index.ts');
  const { getEvents, getTamers } = await import('/src/data/index.ts');
  const { greedyPolicy } = await import('/src/sim/policies/greedy.ts');
  const { createSimRng } = await import('/src/sim/rng.ts');
  useGame.getState().setSpeed('off');
  const painted = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const scrollers = () => [...document.querySelectorAll('div')].filter(
    (el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && shown(el));

  window.__check = () => {
    if (document.documentElement.scrollWidth > innerWidth) return '가로로 넘침';
    for (const el of scrollers()) {
      // 24px은 ScrollArea의 END_GAP과 같음 (아래 여백)
      if (el.scrollHeight - el.clientHeight - el.scrollTop <= 24) continue;
      if (el.parentElement.querySelector(':scope > div [data-testid="scroll-more"]')) continue;
      if (document.querySelector('[data-testid^="shop-jump"]')) continue;
      // 표시가 없으면 아래 끝에 걸쳐 잘린 글이나 단추라도 있어야 함
      const bottom = el.getBoundingClientRect().bottom;
      const cut = [...el.querySelectorAll('button, p, span, b, h2')].some((x) => {
        const r = x.getBoundingClientRect();
        return shown(x) && x.textContent.trim() && r.top < bottom - 8 && r.bottom > bottom + 6;
      });
      if (!cut) return '아래에 ' + (el.scrollHeight - el.clientHeight - Math.round(el.scrollTop)) + 'px 더 있는데 티가 안 남';
    }
    return '';
  };
  window.__show = async (state, extra = {}) => {
    useGame.setState({ state, view: null, panel: null, lastEvents: [], ...extra });
    await painted();
    await painted();
  };
  window.__kept = {};
  /** 테이머마다 한 판: 화면 수와 문제 목록 */
  window.__tour = async () => {
    const bad = {};
    let count = 0;
    const look = async (state, label) => {
      await window.__show(state);
      count++;
      const problem = window.__check();
      if (problem) bad[state.phase + ': ' + problem] ??= label;
    };
    for (const { id: tamerId } of getTamers()) {
      const ctx = { rng: createSimRng(1), tamerId, evolve: 'asap', hazard: 0 };
      let state = core.applyAction(core.createInitialState(1, core.fullUnlocks()), { type: 'startRun', tamerId }).state;
      let last = '';
      for (let i = 0; i < 5000; i++) {
        const legal = core.getLegalActions(state);
        const key = [state.phase, state.pending?.kind, state.battle?.kind, JSON.stringify(state.pending)?.length].join();
        if (key !== last) await look(state, tamerId + ' ' + (state.run?.act ?? 0) + '막');
        last = key;
        window.__kept[state.phase] = state;
        if (legal.length === 0) break;
        // 3막 끝까지 보도록 HP를 채워 가며 진행
        if (state.battle) { state = structuredClone(state); state.run.hp = state.run.maxHp; }
        state = core.applyAction(state, greedyPolicy(state, core.getLegalActions(state), ctx)).state;
      }
    }
    for (const event of getEvents()) {
      const state = structuredClone(window.__kept.map);
      state.phase = 'event';
      state.pending = { kind: 'event', eventId: event.id };
      await look(state, event.title);
    }
    return { count, bad: Object.entries(bad).map(([k, v]) => k + ' (' + v + ')'), phases: Object.keys(window.__kept) };
  };
  /** 지금 열린 스크롤 칸(창·카드 고르기) */
  window.__area = () => {
    const el = document.querySelector('[data-testid="scroll-area"]');
    if (!el) return null;
    return { top: Math.round(el.scrollTop), left: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
      more: !!document.querySelector('[data-testid="scroll-more"]') };
  };
  window.__scrollEnd = async () => {
    const el = document.querySelector('[data-testid="scroll-area"]');
    el.scrollTop = el.scrollHeight;
    await painted();
    await painted();
  };
})()`;

/** 열린 스크롤 칸이 맨 위에서 시작하고, 표시가 맞고, 누르면 내려가고, 끝에서는 없어지는지 */
async function checkArea(browser, label) {
  const start = await browser.eval('window.__area()');
  if (!start) return fail(`${label}: 스크롤 칸이 없음`);
  if (start.top !== 0) fail(`${label}: 맨 위가 아니라 ${start.top}px 아래에서 시작`);
  if (start.more !== start.left > 24)
    fail(`${label}: 남은 ${start.left}px인데 표시 ${start.more ? '있음' : '없음'}`);
  if (!start.more) return;
  await browser.tap('[data-testid="scroll-more"]');
  await sleep(SETTLE_MS * 2);
  const moved = await browser.eval('window.__area()');
  if (!moved || moved.top <= 0) fail(`${label}: 표시를 눌러도 내려가지 않음`);
  await browser.eval('window.__scrollEnd()');
  const end = await browser.eval('window.__area()');
  if (!end || end.more) fail(`${label}: 끝까지 내려도 표시가 남음`);
}

async function checkPhone(origin, { name, width, height }) {
  const browser = await launchBrowser({ width, height });
  try {
    await browser.goto(`${origin}/?seed=1`);
    await browser.eval(SETUP);
    const title = await browser.eval('window.__check()');
    if (title) fail(`${name} 제목: ${title}`);
    const tour = await browser.eval('window.__tour()');
    for (const problem of tour.bad) fail(`${name} ${problem}`);
    for (const phase of ['map', 'battle', 'reward', 'shop', 'rest', 'treasure', 'actClear'])
      if (!tour.phases.includes(phase)) fail(`${name}: ${phase} 화면을 보지 못함`);

    // 창: 설정을 끝까지 내린 뒤 열어도 맨 위부터 보이는지
    const openPanel = (panel) =>
      browser.eval(
        `import('/src/ui/store.ts').then((m) => m.useGame.getState().setPanel('${panel}'))`,
      );
    await browser.eval('window.__show(window.__kept.map)');
    for (const panel of [...PANELS, 'deck']) {
      await openPanel('settings');
      await sleep(SETTLE_MS);
      await browser.eval('window.__scrollEnd()');
      if (panel === 'settings') await openPanel('guide');
      await openPanel(panel);
      await sleep(SETTLE_MS);
      await checkArea(browser, `${name} ${panel} 창`);
    }
    // 카드 고르기 (휴식의 강화)
    await browser.eval('window.__show(window.__kept.rest)');
    await sleep(SETTLE_MS);
    await browser.tap('[data-testid="rest-upgrade"]');
    await sleep(SETTLE_MS);
    await checkArea(browser, `${name} 카드 고르기`);
    if ((await browser.eval('window.__game().phase')) !== 'rest')
      fail(`${name} 카드 고르기: 표시를 눌렀는데 카드가 골라짐`);
    if (browser.errors.length > 0) fail(`${name} 페이지 오류: ${browser.errors.join(' / ')}`);
    console.log(
      `${name} (${width}×${height}): 화면 ${tour.count}장과 창 ${PANELS.length + 2}개 확인`,
    );
  } finally {
    await browser.close();
  }
}

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
try {
  await Promise.all(PHONES.map((phone) => checkPhone(origin, phone)));
} finally {
  await server.close();
}
