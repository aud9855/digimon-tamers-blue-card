// 자동 확인 (04 T1-9): 화면 폭 360px에서 전투 하나를 화면 조작만으로 끝까지 해 봄.
// 높이는 640px과 낮은 화면 568px 두 가지. 턴 끝 버튼이 화면 안에 있는지, 적 칸 여러 점을 누르면 그 적이 잡히는지도 봄.
// 개발 서버를 띄우고, greedy 봇이 고른 행동을 카드·적·버튼을 눌러 실행합니다.
// 실행: npm run e2e
import { createServer } from 'vite';
import { launchBrowser, sleep } from './browser.mjs';
import { checkOverlap } from './overlap.mjs';

const WIDTH = 360;
// E2E_HEIGHT를 주면 그 높이만 (둘을 따로 띄워 동시에 돌릴 때)
const HEIGHTS = process.env.E2E_HEIGHT ? [Number(process.env.E2E_HEIGHT)] : [640, 568];
const SEEDS = [1, 7];
const MAX_STEPS = 400;
// 화면이 바뀐 직후 누르기를 잠깐 막는 시간(src/ui/inputGuard.ts의 INPUT_LOCK_MS)보다 조금 길게 기다림
const SETTLE_MS = 450;

function fail(message) {
  console.error(`실패: ${message}`);
  process.exitCode = 1;
}

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const address = server.httpServer.address();
const origin = `http://127.0.0.1:${address.port}`;
// 적 칸의 가운데·아래쪽·왼쪽 점을 눌렀을 때 그 적 버튼이 잡히는지 (다른 요소가 덮지 않는지)
const HIT_CHECK = `(() => {
  const bad = [];
  for (const el of document.querySelectorAll('button[data-enemy-index]')) {
    const r = el.getBoundingClientRect();
    const i = el.dataset.enemyIndex;
    const pts = [[r.x + r.width / 2, r.y + r.height / 2], [r.x + r.width / 2, r.bottom - 3], [r.x + 4, r.y + r.height / 2]];
    for (const [x, y] of pts) {
      const hit = document.elementFromPoint(x, y)?.closest('[data-enemy-index]');
      if (!hit || hit.dataset.enemyIndex !== i) bad.push(i + '@' + Math.round(x) + ',' + Math.round(y));
    }
  }
  const end = document.querySelector('[data-testid="end-turn"]');
  if (end && end.getBoundingClientRect().bottom > window.innerHeight) bad.push('턴 끝 버튼이 화면 밖');
  return bad;
})()`;

// 저장된 기록을 지워 새 기기처럼 만듦 (이 확인용 브라우저의 저장만)
const WIPE_RECORDS = `() => new Promise((resolve, reject) => {
  const req = indexedDB.open('digimon-blue-card', 1);
  req.onsuccess = () => {
    const tx = req.result.transaction('save', 'readwrite');
    for (const key of ['profile', 'history', 'daily']) tx.objectStore('save').delete(key);
    tx.oncomplete = () => { req.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
})`;

// 덱·더미 보기 창: 화면 안에 들어오고, 가로로 넘치지 않고, 닫기가 화면 안에 있는지
const PANEL_CHECK = (testId, contentId = 'pile-list') => `(() => {
  const panel = document.querySelector('[data-testid="${testId}"]');
  if (!panel) return '창이 열리지 않음';
  const close = document.querySelector('[data-testid="panel-close"]')?.getBoundingClientRect();
  if (!close || close.bottom > window.innerHeight || close.height < 44) return '닫기 단추가 화면 밖이거나 작음';
  if (document.documentElement.scrollWidth > window.innerWidth) return '가로로 넘침';
  if (!panel.querySelector('[data-testid="${contentId}"]')) return '내용이 없음';
  return '';
})()`;

// 카드를 고른 화면: core가 알려 준 적마다 예상 피해가 보이고, 모든 표시가 화면 안에 있고
// 서로 겹치거나 내기 영역에 덮이지 않는지. 피해가 없는 카드면 표시도 없어야 함
const PREVIEW_CHECK = (cardUid) => `(async () => {
  const { previewAttack } = await import('/src/core/index.ts');
  const want = previewAttack(window.__game(), ${cardUid}).map((p) => p.enemyIndex).join();
  const shown = [...document.querySelectorAll('[data-testid="attack-preview"]')]
    .map((el) => el.closest('[data-enemy-index]').dataset.enemyIndex).join();
  if (want !== shown) return '표시한 적이 다름 (' + want + ' / ' + shown + ')';
  const boxes = [...document.querySelectorAll('[data-testid="attack-preview"] > span, [data-testid="middle"]:has(*), [data-testid="incoming"], [data-pile], [data-testid="end-turn"]')]
    .map((el) => el.getBoundingClientRect());
  if (boxes.some((r) => r.left < 0 || r.right > window.innerWidth)) return '화면 밖으로 나감';
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  if (boxes.some((a, i) => boxes.some((b, j) => i < j && hit(a, b)))) return '표시끼리 겹침';
  return '';
})()`;

// 보상 화면: 카드 3장과 건너뛰기가 스크롤 없이 화면 안에 있는지
const REWARD_CHECK = `(() => {
  const offer = document.querySelector('[data-testid="offer"]');
  const skip = document.querySelector('[data-testid="skip"]')?.getBoundingClientRect();
  if (!offer || !skip) return '카드나 건너뛰기가 없음';
  if (skip.bottom > window.innerHeight) return '건너뛰기가 화면 밖';
  if (offer.getBoundingClientRect().bottom > offer.parentElement.getBoundingClientRect().bottom) return '카드가 잘림';
  if (document.documentElement.scrollWidth > window.innerWidth) return '가로로 넘침';
  if (!document.querySelector('[data-testid="gain-bits"]')) return '얻은 비트가 안 보임';
  return '';
})()`;

/** 요소를 길게 누름 (src/ui/input/drag.ts의 LONG_PRESS_MS보다 길게) */
async function longPress(browser, selector) {
  const r = await browser.rect(selector);
  if (!r) throw new Error('없는 요소: ' + selector);
  await browser.mouse('mousePressed', r.x, r.y);
  await sleep(600);
  await browser.mouse('mouseReleased', r.x, r.y);
}

async function checkPanel(browser, openSelector, testId, label, { contentId, long = false } = {}) {
  if (long) await longPress(browser, openSelector);
  else await browser.tap(openSelector);
  await sleep(SETTLE_MS);
  const bad = await browser.eval(PANEL_CHECK(testId, contentId));
  if (bad) fail(`${label}: ${bad}`);
  await browser.tap('[data-testid="panel-close"]');
  await sleep(SETTLE_MS);
  if (await browser.eval(`!!document.querySelector('[data-testid="${testId}"]')`)) {
    fail(`${label}: 닫기로 닫히지 않음`);
  }
  return !bad;
}

for (const HEIGHT of HEIGHTS) {
  const browser = await launchBrowser({ width: WIDTH, height: HEIGHT });

  try {
    for (const seed of SEEDS) {
      await browser.goto(`${origin}/?debug=battle&seed=${seed}&steps=0`);
      if ((await browser.eval('window.__game().phase')) !== 'battle') {
        fail(`시드 ${seed}: 전투로 시작하지 않음`);
        continue;
      }
      await sleep(SETTLE_MS);
      // 연출은 빠르게
      await browser.tap('[data-testid="speed"]');
      // 뽑을·버림 더미 창 (턴 끝 버튼이 밀려나지 않았는지는 아래 HIT_CHECK가 봄)
      const okDraw = await checkPanel(
        browser,
        '[data-pile="draw"]',
        'draw-panel',
        `시드 ${seed}, 높이 ${HEIGHT} 뽑을 더미`,
      );
      const okDiscard = await checkPanel(
        browser,
        '[data-pile="discard"]',
        'discard-panel',
        `시드 ${seed}, 높이 ${HEIGHT} 버림 더미`,
      );
      if (okDraw && okDiscard) console.log(`시드 ${seed}, 높이 ${HEIGHT}: 더미 창 확인`);

      // 정보 창: 적을 짧게 누르기, 파트너 판
      const where = `시드 ${seed}, 높이 ${HEIGHT}`;
      const info = { contentId: 'battle-info' };
      const enemySel = 'button[data-enemy-index]';
      let okInfo = await checkPanel(
        browser,
        enemySel,
        'battleInfo-panel',
        `${where} 적 정보`,
        info,
      );
      okInfo =
        (await checkPanel(
          browser,
          '[data-testid="partner-info"]',
          'battleInfo-panel',
          `${where} 파트너 정보`,
          info,
        )) && okInfo;
      const evolve = await browser.eval(`(() => {
        const r = document.querySelector('[data-testid="evolve"]').getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + 6;
        return { x, y, covered: !!document.elementFromPoint(x, y)?.closest('[data-enemy-index]') };
      })()`);
      if (evolve.covered) {
        await browser.mouse('mousePressed', evolve.x, evolve.y);
        await sleep(40);
        await browser.mouse('mouseReleased', evolve.x, evolve.y);
        await sleep(SETTLE_MS);
        if (await browser.eval(`!!document.querySelector('[data-testid="battleInfo-panel"]')`)) {
          fail(`${where}: 진화 버튼 윗부분을 눌렀는데 적 정보 창이 열림`);
          okInfo = false;
          await browser.tap('[data-testid="panel-close"]');
          await sleep(SETTLE_MS);
        }
      }
      if (okInfo) {
        console.log(
          `${where}: 정보 창 확인${evolve.covered ? ' (진화 버튼과 겹친 자리 포함)' : ''}`,
        );
      }

      let longPressChecked = false;
      let previewsChecked = 0;
      let steps = 0;
      let overflow = 0;
      while (steps < MAX_STEPS) {
        // 재생이 끝날 때까지 기다림
        for (let i = 0; i < 100; i++) {
          if (!(await browser.eval(`!!document.querySelector('[data-testid="playback"]')`))) break;
          await sleep(50);
        }
        if ((await browser.eval('window.__game().phase')) !== 'battle') break;
        await sleep(SETTLE_MS);
        // 가로로 넘치는 곳이 없어야 함 (03 9.2 기준 폭 360px)
        overflow = Math.max(overflow, await browser.eval('document.documentElement.scrollWidth'));
        const bad = await browser.eval(HIT_CHECK);
        if (bad.length > 0) {
          fail(`시드 ${seed}, 높이 ${HEIGHT}: 누를 수 없는 곳 ${bad.join(' ')}`);
          break;
        }

        const action = await browser.eval('window.__bot()');
        const before = await browser.eval('JSON.stringify(window.__game())');
        if (action.type === 'playCard') {
          await browser.tap(`[data-card-uid="${action.cardUid}"]`);
          const preview = await browser.eval(PREVIEW_CHECK(action.cardUid));
          if (preview) fail(`${where} 예상 피해: ${preview}`);
          else previewsChecked++;
          // 첫 공격 카드: 고른 채 적을 길게 누르면 정보 창만 열리고 카드는 나가지 않아야 함
          if (action.targetIndex !== undefined && !longPressChecked) {
            longPressChecked = true;
            const ok = await checkPanel(
              browser,
              `button[data-enemy-index="${action.targetIndex}"]`,
              'battleInfo-panel',
              `${where} 길게 눌러 적 정보`,
              { ...info, long: true },
            );
            if ((await browser.eval('JSON.stringify(window.__game())')) !== before) {
              fail(`${where}: 적을 길게 눌렀는데 카드가 나감`);
              break;
            }
            if (ok) console.log(`${where}: 카드를 고른 채 길게 누르기 확인`);
          }
          if (action.targetIndex === undefined) await browser.tap('[data-testid="play-zone"]');
          else await browser.tap(`button[data-enemy-index="${action.targetIndex}"]`);
        } else if (action.type === 'evolve') {
          await browser.tap('[data-testid="evolve"]');
          if (await browser.eval(`document.body.innerText.includes('한 번 더')`)) {
            await browser.tap('[data-testid="evolve"]');
          }
        } else if (action.type === 'endTurn') {
          await browser.tap('[data-testid="end-turn"]');
        } else {
          fail(`시드 ${seed}: 전투 중에 예상하지 못한 행동 ${action.type}`);
          break;
        }
        for (let i = 0; i < 100; i++) {
          if (!(await browser.eval(`!!document.querySelector('[data-testid="playback"]')`))) break;
          await sleep(50);
        }
        if ((await browser.eval('JSON.stringify(window.__game())')) === before) {
          fail(`시드 ${seed}: 화면 조작이 반영되지 않음 ${JSON.stringify(action)}`);
          break;
        }
        steps++;
      }

      console.log(`${where}: 예상 피해 표시 확인 (카드 ${previewsChecked}번)`);
      if (!longPressChecked) fail(`${where}: 공격 카드를 낼 일이 없어 길게 누르기를 확인하지 못함`);
      const phase = await browser.eval('window.__game().phase');
      if (!['reward', 'runWon', 'runLost'].includes(phase)) {
        fail(`시드 ${seed}: 전투가 끝나지 않음 (국면 ${phase}, 조작 ${steps}번)`);
      } else if (overflow > WIDTH) {
        fail(`시드 ${seed}: 화면이 가로로 넘침 (${overflow}px)`);
      } else {
        console.log(
          `시드 ${seed}, 높이 ${HEIGHT}: 전투 끝 (${phase}), 화면 조작 ${steps}번, 폭 ${overflow}px`,
        );
      }
      // 보상 화면: 길게 누르면 크게만 보이고, 짧게 누르면 덱에 들어감
      if (phase === 'reward') {
        await sleep(SETTLE_MS);
        const bad = await browser.eval(REWARD_CHECK);
        if (bad) fail(`${where} 보상: ${bad}`);
        const deck = 'window.__game().run.deck.length';
        const size = await browser.eval(deck);
        const card = '[data-offer-index="0"]';
        const zoomed = `!!document.querySelector('[data-testid="card-zoom"]')`;
        const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' };
        // 여는 방법과 닫는 방법: 닫은 뒤에도 카드가 골라지지 않아야 함
        const WAYS = [
          [
            '터치, 누르기',
            () => browser.touch(card, 700),
            () => browser.tap('[data-testid="card-zoom"]'),
          ],
          [
            '마우스, Enter',
            () => longPress(browser, card),
            async () => {
              await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', ...enter });
              await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', ...enter });
            },
          ],
          ['터치, 뒤로 가기', () => browser.touch(card, 700), () => browser.eval('history.back()')],
        ];
        let okZoom = true;
        for (const [name, open, close] of WAYS) {
          await open();
          await sleep(SETTLE_MS);
          const opened = await browser.eval(zoomed);
          await close();
          await sleep(SETTLE_MS);
          const left = await browser.eval(zoomed);
          if (!opened || left || (await browser.eval(deck)) !== size) {
            okZoom = false;
            fail(`${where} 보상 크게 보기(${name}): 열림 ${opened}, 닫은 뒤 남음 ${left}`);
            break;
          }
        }
        if (okZoom) {
          await browser.touch(card, 60);
          if ((await browser.eval(deck)) !== size + 1) fail(`${where} 보상: 카드를 고를 수 없음`);
          else if (!bad) console.log(`${where}: 보상 화면 확인`);
        }
      }
    }
    // 모든 조우의 적 칸이 파트너 줄을 덮지 않는지 (게이지가 있는 테이머로: 파트너 줄이 가장 높음)
    await browser.goto(`${origin}/?debug=battle&seed=1&steps=0&tamer=rika`);
    await sleep(SETTLE_MS);
    const overlap = await checkOverlap(browser);
    for (const line of overlap.bad) fail(`높이 ${HEIGHT} 겹침: ${line}`);
    if (overlap.bad.length === 0) {
      console.log(`높이 ${HEIGHT}: 적 칸 겹침 없음 (${overlap.seen}가지)`);
    }
    // 카드의 이름·설명이 "…"로 잘리지 않는지 (폭만 상관있어 높이 하나에서만)
    if (HEIGHT === 640) {
      const fit = await browser.eval(
        `import('/scripts/e2e/card-fit.tsx').then((m) => m.checkCardFit(window.__game()))`,
      );
      if (!fit.seen) throw new Error('카드 글 검사: 그린 카드가 없음');
      for (const line of fit.bad) fail(`카드 글 잘림: ${line}`);
      if (fit.bad.length === 0) console.log(`카드 이름·설명 잘림 없음 (${fit.seen}가지)`);
    }
    // 연출을 켠 채 카드를 내고 턴을 넘기는 동안 화면이 옆으로 밀리지 않는지 (빛줄기·흔들기·컷인)
    await browser.goto(`${origin}/?debug=battle&seed=1&steps=0&tamer=henry`);
    await sleep(SETTLE_MS);
    const played = await browser.eval(`(async () => {
      const { useGame } = await import('/src/ui/store.ts');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      let widest = 0;
      let samples = 0;
      const timer = setInterval(() => {
        if (!useGame.getState().view) return;
        samples += 1;
        widest = Math.max(widest, document.documentElement.scrollWidth);
      }, 30);
      useGame.getState().setSpeed('fast');
      for (let i = 0; i < 12 && window.__game().phase === 'battle'; i++) {
        useGame.getState().dispatch(window.__bot());
        while (useGame.getState().view) await wait(20);
      }
      clearInterval(timer);
      return { widest, samples };
    })()`);
    if (played.samples === 0) fail(`높이 ${HEIGHT} 연출: 재생되지 않음`);
    else if (played.widest > WIDTH) fail(`높이 ${HEIGHT} 연출: 가로로 넘침 (${played.widest}px)`);
    else console.log(`높이 ${HEIGHT}: 연출 중 가로 넘침 없음 (${played.samples}번 확인)`);
    // 업적 창 (02 20.3): 제목 화면에서 열고 닫기
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    if (
      await checkPanel(
        browser,
        '[data-testid="title-achievements"]',
        'achievements-panel',
        `높이 ${HEIGHT} 업적`,
        { contentId: 'achievements' },
      )
    ) {
      console.log(`높이 ${HEIGHT}: 업적 창 확인`);
    }
    // 꾸미기 (02 20.4): 열린 것을 고르면 제목 화면에 보이고, 새로고침해도 남음. 잠긴 것은 눌러도 그대로
    await browser.eval(`import('/src/ui/store.ts').then(({ useGame }) => {
      const { profile } = useGame.getState();
      useGame.setState({ profile: { ...profile, achievements: ['win_takato', 'unhurt_elite'] } });
    })`);
    await browser.tap('[data-testid="title-achievements"]');
    await sleep(SETTLE_MS);
    await browser.tap('[data-testid="open-cosmetics"]');
    await browser.tap('[data-cosmetic="back_takato"]');
    await browser.tap('[data-cosmetic="back_rika"]');
    await browser.tap('[data-cosmetic="title_calm"]');
    const small = await browser.eval(`[...document.querySelectorAll('[data-cosmetic]')]
      .filter((el) => el.getBoundingClientRect().height < 44).length`);
    if (small > 0) fail(`높이 ${HEIGHT} 꾸미기: 누르기에 작은 단추 ${small}개`);
    await browser.tap('[data-testid="panel-close"]');
    await sleep(SETTLE_MS);
    const COSMETICS = `[document.querySelector('[data-card-back]')?.dataset.cardBack,
      document.querySelector('[data-testid="chosen-title"]')?.textContent].join()`;
    const picked = await browser.eval(COSMETICS);
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    const kept = await browser.eval(COSMETICS);
    const wanted = 'back_takato,여유로운 승부사';
    if (picked !== wanted || kept !== wanted) {
      fail(`높이 ${HEIGHT} 꾸미기: 고른 뒤 ${picked}, 새로고침 뒤 ${kept}`);
    } else console.log(`높이 ${HEIGHT}: 꾸미기 고르기와 저장 확인`);
    // 판 기록 (02 21절): 끝낸 판이 새로고침 뒤에도 남고, 자세히 보고, 같은 시드로 다시 시작함
    await browser.goto(`${origin}/?seed=5`);
    await browser.eval(`(() => {
      for (let a = window.__bot(); a; a = window.__bot()) window.__dispatch(a);
    })()`);
    await sleep(SETTLE_MS);
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    await browser.tap('[data-testid="title-history"]');
    await sleep(SETTLE_MS);
    const listBad = await browser.eval(PANEL_CHECK('history-panel', 'history'));
    if (listBad) fail(`높이 ${HEIGHT} 판 기록: ${listBad}`);
    await browser.tap('[data-history]');
    await sleep(SETTLE_MS);
    const detailBad = await browser.eval(PANEL_CHECK('history-panel', 'history-detail'));
    if (detailBad) fail(`높이 ${HEIGHT} 판 기록 자세히: ${detailBad}`);
    await browser.tap('[data-testid="history-replay"]');
    await sleep(SETTLE_MS);
    const again = await browser.eval(
      `[window.__game().seed, window.__game().phase, window.__game().run?.tamerId].join()`,
    );
    if (again !== '5,startChip,takato') fail(`높이 ${HEIGHT} 다시 하기: ${again}`);
    else console.log(`높이 ${HEIGHT}: 판 기록과 다시 하기 확인`);
    // 기록 옮기기 (02 22절): 코드를 복사하고, 빈 기기에서 붙여넣으면 기록이 돌아옴
    const openTransfer = async () => {
      await browser.goto(`${origin}/?seed=1`);
      await sleep(SETTLE_MS);
      await browser.tap('[data-testid="settings"]');
      await sleep(SETTLE_MS);
      await browser.eval(
        `document.querySelector('[data-testid="open-transfer"]').scrollIntoView({ block: 'center' })`,
      );
      await browser.tap('[data-testid="open-transfer"]');
      await sleep(SETTLE_MS);
    };
    await openTransfer();
    const transferBad = await browser.eval(PANEL_CHECK('transfer-panel', 'transfer'));
    if (transferBad) fail(`높이 ${HEIGHT} 기록 옮기기: ${transferBad}`);
    const code = await browser.eval(
      `document.querySelector('[data-testid="transfer-code"]').value`,
    );
    await browser.tap('[data-testid="transfer-copy"]');
    await sleep(SETTLE_MS);
    if (
      !(await browser.eval(
        `document.querySelector('[data-testid="transfer-copy-note"]').textContent`,
      ))
    )
      fail(`높이 ${HEIGHT} 기록 옮기기: 복사 결과가 안 보임`);
    // 기록을 지워 새 기기처럼 만듦 (이 확인용 브라우저의 저장만)
    await browser.eval(`(${WIPE_RECORDS})()`);
    await openTransfer();
    const wiped = await browser.eval(
      `import('/src/ui/store.ts').then((m) => m.useGame.getState().history.length)`,
    );
    if (wiped !== 0) fail(`높이 ${HEIGHT} 가져오기 준비: 기록이 ${wiped}개 남음`);
    await browser.tap('[data-testid="transfer-input"]');
    await browser.send('Input.insertText', { text: code });
    await browser.eval(
      `document.querySelector('[data-testid="transfer-import"]').scrollIntoView({ block: 'center' })`,
    );
    await browser.tap('[data-testid="transfer-import"]');
    await sleep(SETTLE_MS);
    const imported = await browser.eval(
      `document.querySelector('[data-testid="transfer-result"]')?.textContent ?? ''`,
    );
    if (!imported.includes('판 기록 1개')) fail(`높이 ${HEIGHT} 가져오기: ${imported}`);
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    await browser.tap('[data-testid="title-history"]');
    await sleep(SETTLE_MS);
    const restored = await browser.eval(`document.querySelectorAll('[data-history]').length`);
    if (restored !== 1) fail(`높이 ${HEIGHT} 가져온 뒤 새로고침: 기록 ${restored}개`);
    else console.log(`높이 ${HEIGHT}: 기록 옮기기 확인`);
    // 상점: 아래에 있는 칩과 카드 지우기를 첫 화면에서 알리고, 누르면 그 자리로 내려감 (03 9.2)
    await browser.goto(`${origin}/?seed=1`);
    await browser.eval(`(async () => {
      const { useGame } = await import('/src/ui/store.ts');
      const { botRunState } = await import('/src/ui/debug.ts');
      const state = structuredClone(botRunState(3, 1, 'shop'));
      state.run.bits = 999;
      useGame.setState({ state, view: null });
    })()`);
    await sleep(SETTLE_MS);
    // 첫 화면에서 scrollIntoView 없이 진열 칸 안에 보이는지
    const shopSeen = (selector) =>
      browser.eval(`(() => {
        const list = document.querySelector('[data-testid="shop-list"]')?.getBoundingClientRect();
        const el = document.querySelector('${selector}')?.getBoundingClientRect();
        if (!list || !el) return '없음';
        if (el.top < list.top - 1 || el.bottom > list.bottom + 1) return '안 보임';
        if (el.left < 0 || el.right > innerWidth) return '옆으로 넘침';
        return el.height < 44 ? '너무 작음' : '';
      })()`);
    for (const [jump, target] of [
      ['shop-jump-chips', '[data-shop-chip="0"]'],
      ['shop-jump-remove', '[data-testid="shop-remove"]'],
    ]) {
      await browser.eval(`document.querySelector('[data-testid="shop-list"]').scrollTop = 0`);
      const jumpBad = await shopSeen(`[data-testid="${jump}"]`);
      if (jumpBad) fail(`높이 ${HEIGHT} 상점 ${jump}: ${jumpBad}`);
      await browser.tap(`[data-testid="${jump}"]`);
      await sleep(SETTLE_MS * 2);
      const targetBad = await shopSeen(target);
      if (targetBad) fail(`높이 ${HEIGHT} 상점 ${jump} 누른 뒤: ${targetBad}`);
    }
    // 보여 준 카드 지우기 값만큼 비트가 줄어드는지
    const shopBits = () =>
      browser.eval(`import('/src/ui/store.ts').then((m) => m.useGame.getState().state.run.bits)`);
    const shownPrice = await browser.eval(
      `document.querySelector('[data-testid="shop-remove-price"]')?.textContent ?? '없음'`,
    );
    const bitsBefore = await shopBits();
    await browser.tap('[data-testid="shop-remove"]');
    await browser.tap('[data-pick-uid]');
    await sleep(SETTLE_MS);
    const paid = bitsBefore - (await shopBits());
    if (paid <= 0 || shownPrice !== `${paid} 비트`)
      fail(`높이 ${HEIGHT} 상점 카드 지우기 값: 화면 ${shownPrice}, 실제 ${paid}`);
    if (await browser.eval(`!!document.querySelector('[data-testid="shop-jump-remove"]')`))
      fail(`높이 ${HEIGHT} 상점: 지운 뒤에도 카드 지우기 안내가 남음`);
    else console.log(`높이 ${HEIGHT}: 상점 안내 확인`);
    // 상점 상태를 다음 확인에 남기지 않게 새 판으로
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    // 오류 기록 (03 9.4): 난 오류가 새로고침해도 남고, 복사·지우기가 되고, 그릴 수 없는 상태도 적힘
    const openErrors = async () => {
      await browser.goto(`${origin}/?seed=1`);
      await sleep(SETTLE_MS);
      await browser.tap('[data-testid="settings"]');
      await sleep(SETTLE_MS);
      await browser.eval(
        `document.querySelector('[data-testid="open-errors"]').scrollIntoView({ block: 'center' })`,
      );
      await browser.tap('[data-testid="open-errors"]');
      await sleep(SETTLE_MS);
    };
    const loggedErrors = () =>
      browser.eval(
        `import('/src/ui/errorLog.ts').then((m) => m.readErrors().map((e) => e.source + ':' + e.message).join('|'))`,
      );
    const before = await loggedErrors();
    if (before) fail(`높이 ${HEIGHT} 검사 도중 난 오류: ${before}`);
    await browser.eval(
      `dispatchEvent(new ErrorEvent('error', { error: new Error('확인용 오류') }))`,
    );
    await browser.eval(`(async () => {
      const { useGame } = await import('/src/ui/store.ts');
      const state = structuredClone(useGame.getState().state);
      useGame.setState({ state: { ...state, phase: 'shop' } });
    })()`);
    await sleep(SETTLE_MS);
    if (!(await browser.eval(`!!document.querySelector('[data-testid="error-copy"]')`)))
      fail(`높이 ${HEIGHT} 오류 화면: 복사 버튼이 없음`);
    await openErrors();
    const errorsBad = await browser.eval(PANEL_CHECK('errors-panel', 'errors'));
    if (errorsBad) fail(`높이 ${HEIGHT} 오류 기록: ${errorsBad}`);
    const logged = await loggedErrors();
    if (!/^screen:상태가 맞지 않음.*\|script:Error: 확인용 오류$/.test(logged))
      fail(`높이 ${HEIGHT} 오류 기록 내용: ${logged}`);
    for (const id of ['errors-copy', 'errors-clear', 'errors-clear']) {
      await browser.eval(
        `document.querySelector('[data-testid="${id}"]').scrollIntoView({ block: 'center' })`,
      );
      await browser.tap(`[data-testid="${id}"]`);
      await sleep(SETTLE_MS);
      if (
        id === 'errors-copy' &&
        !(await browser.eval(`document.querySelector('[data-testid="errors-note"]').textContent`))
      )
        fail(`높이 ${HEIGHT} 오류 기록: 복사 결과가 안 보임`);
    }
    if (!(await browser.eval(`!!document.querySelector('[data-testid="errors-empty"]')`)))
      fail(`높이 ${HEIGHT} 오류 기록: 지워지지 않음`);
    else console.log(`높이 ${HEIGHT}: 오류 기록 확인`);
    // 깨뜨린 상태가 저장에 남지 않게 새로 시작
    await browser.eval(`import('/src/ui/store.ts').then((m) => m.useGame.getState().newGame(1))`);
    // 오늘의 판 (02 23절): 새로고침해도 이어지고, 처음 끝낸 판만 기록되고, 그 뒤는 연습
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    await browser.tap('[data-testid="daily-start"]');
    await sleep(SETTLE_MS);
    const dailyWant = await browser.eval(`(async () => {
      const { dailyRun } = await import('/src/core/index.ts');
      const { dayOf } = await import('/src/ui/daily.ts');
      const { seed, tamerId } = dailyRun(dayOf(new Date()));
      return [seed, tamerId].join();
    })()`);
    await browser.goto(`${origin}/`);
    await sleep(SETTLE_MS);
    const dailyGot = await browser.eval(
      `[window.__game().seed, window.__game().run?.tamerId].join()`,
    );
    if (dailyGot !== dailyWant) fail(`높이 ${HEIGHT} 오늘의 판: ${dailyGot} / ${dailyWant}`);
    const finishDaily = async () => {
      await browser.eval(`(() => {
        for (let a = window.__bot(); a; a = window.__bot()) window.__dispatch(a);
      })()`);
      await sleep(SETTLE_MS);
      // 처음 전투에서 저절로 열린 "하는 법" 창이 결과 화면을 덮고 있으면 닫음
      const opened = await browser.eval(
        `document.querySelector('[data-testid$="-panel"]')?.dataset.testid ?? ''`,
      );
      if (opened) {
        if (opened !== 'guide-panel') fail(`높이 ${HEIGHT} 오늘의 판: 뜻밖의 창 ${opened}`);
        await browser.tap('[data-testid="panel-close"]');
        await sleep(SETTLE_MS);
      }
      if (await browser.eval(`!!document.querySelector('[data-testid="ending-next"]')`)) {
        await browser.tap('[data-testid="ending-next"]');
        await sleep(SETTLE_MS);
      }
      const note = await browser.eval(
        `document.querySelector('[data-testid="daily-note"]')?.textContent ?? ''`,
      );
      await browser.tap('[data-testid="new-game"]');
      await sleep(SETTLE_MS);
      return note;
    };
    const firstNote = await finishDaily();
    if (!firstNote.includes('기록에 남겼습니다'))
      fail(`높이 ${HEIGHT} 오늘의 판 기록: ${firstNote}`);
    await browser.tap('[data-testid="daily-start"]');
    await sleep(SETTLE_MS);
    const againNote = await finishDaily();
    if (!againNote.includes('연습')) fail(`높이 ${HEIGHT} 오늘의 판 연습: ${againNote}`);
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    const dailyStatus = await browser.eval(
      `document.querySelector('[data-testid="daily-status"]').textContent`,
    );
    if (!dailyStatus.includes('오늘 기록'))
      fail(`높이 ${HEIGHT} 오늘의 판 새로고침: ${dailyStatus}`);
    else console.log(`높이 ${HEIGHT}: 오늘의 판 확인`);
    // 탭 두 개 (02 22절): 이 탭이 기록을 모른 채 저장해도 저장소의 기록이 지워지지 않음
    await browser.eval(`(async () => {
      const { createProfile } = await import('/src/core/index.ts');
      const { useGame } = await import('/src/ui/store.ts');
      useGame.setState({ profile: createProfile(), history: [], daily: [] });
    })()`);
    await sleep(SETTLE_MS);
    await browser.goto(`${origin}/?seed=1`);
    await sleep(SETTLE_MS);
    const safe = await browser.eval(`import('/src/ui/store.ts').then((m) => {
      const g = m.useGame.getState();
      return [g.history.length > 0, g.daily.length > 0, Object.keys(g.profile.runs).length > 0].join();
    })`);
    if (safe !== 'true,true,true') fail(`높이 ${HEIGHT} 저장이 기록을 지움: ${safe}`);
    // 변이 고르기 화면 (02 15.1): 3장과 건너뛰기가 화면 안에 있고, 고르면 덱 정보 줄에 보임
    await browser.goto(`${origin}/?debug=bot&seed=1&actions=0&phase=mutation`);
    if ((await browser.eval('window.__game().phase')) !== 'mutation') {
      fail('변이 국면으로 시작하지 않음');
    } else {
      await sleep(SETTLE_MS);
      const cards = await browser.eval(`document.querySelectorAll('[data-mutation]').length`);
      const width = await browser.eval('document.documentElement.scrollWidth');
      const skipInside = await browser.eval(`(() => {
        const r = document.querySelector('[data-testid="skip-mutation"]')?.getBoundingClientRect();
        return !!r && r.bottom <= window.innerHeight && r.right <= window.innerWidth;
      })()`);
      if (cards !== 3) fail(`변이 카드가 3장이 아님 (${cards})`);
      if (width > WIDTH) fail(`변이 화면이 가로로 넘침 (${width}px)`);
      if (!skipInside) fail('건너뛰기 단추가 화면 밖');
      await browser.tap('[data-mutation="0"]');
      await sleep(SETTLE_MS);
      const chosen = await browser.eval('window.__game().run.mutation');
      const shown = await browser.eval(`!!document.querySelector('[data-testid="run-mutation"]')`);
      if (!chosen || !shown) fail(`변이를 고른 뒤 상태·표시가 맞지 않음 (${chosen}, ${shown})`);
      else console.log(`높이 ${HEIGHT}: 변이 화면 확인 (${chosen}), 폭 ${width}px`);
      // 고른 뒤 화면의 머리줄에서 덱 보기
      if (await browser.eval(`!!document.querySelector('[data-testid="open-deck"]')`)) {
        if (
          await checkPanel(browser, '[data-testid="open-deck"]', 'deck-panel', `높이 ${HEIGHT} 덱`)
        ) {
          console.log(
            `높이 ${HEIGHT}: 덱 창 확인 (${await browser.eval('window.__game().phase')})`,
          );
        }
      } else {
        fail(
          `높이 ${HEIGHT}: 변이 뒤 화면에 덱 단추가 없음 (${await browser.eval('window.__game().phase')})`,
        );
      }
    }
    if (browser.errors.length > 0) fail(`페이지 오류: ${browser.errors.join(' / ')}`);
  } finally {
    await browser.close();
  }
}
await server.close();
