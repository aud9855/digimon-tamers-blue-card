// CSS를 맨 먼저: Tailwind의 층 순서(theme, base, components, utilities)가 먼저 정해져야
// 부품 CSS(CardView.css 등)의 components 층이 base 층을 이김
import './index.css';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Action } from '../core/index';
import { App as GameApp } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installErrorLog, recordError, setErrorContext } from './errorLog';
import { NO_GAINS } from './gains';
import {
  isResumable,
  loadDaily,
  loadGame,
  loadHistory,
  loadProfile,
  loadSettings,
  saveDaily,
  saveGame,
  saveHistory,
  saveProfile,
  saveSettings,
} from './save';
import { installMusic } from './music';
import { setAway } from './sound';
import { useGame } from './store';
import { restoreSpritePack } from './spritePack';

// 오류 기록 (03 9.4): 저장을 읽기 전에 켜서 시작할 때의 오류도 적음
setErrorContext(() => {
  const { phase, seed, run, battle } = useGame.getState().state;
  const parts: string[] = [phase];
  if (run) parts.push(`${run.tamerId} ${run.act}막 해저드 ${run.hazard}`);
  if (battle) parts.push(`${battle.encounterId} 턴 ${battle.turn}`);
  return [...parts, `시드 ${seed}`].join(', ');
});
installErrorLog(window);
/** 저장 실패(저장 공간 부족 등)는 게임을 멈추지 않고 적어 두기만 함 */
const failed = (what: string) => (error: unknown) => {
  console.warn(what, error);
  recordError('save', error, what);
};

const params = new URLSearchParams(location.search);
/** 개발 서버, 또는 성능 측정용 빌드(VITE_DEBUG_HOOKS=1, npm run perf)에서만 켜는 확인용 기능 */
const debugHooks = import.meta.env.DEV || import.meta.env.VITE_DEBUG_HOOKS === '1';
/** 개발 서버에서 주소로 상태를 정했으면 저장을 불러오지 않음 */
const devOverride = debugHooks && (params.has('debug') || params.has('seed'));

// 저장 불러오기 (03 9.1): 진행 중인 판이 있으면 그 자리에서 이어 함
// 불러오기가 실패해도(저장소를 못 여는 브라우저 등) 화면은 처음 상태로 그림
try {
  const settings = await loadSettings();
  useGame.setState({ speed: settings.speed, seenGuide: settings.seenGuide });
  useGame.getState().setSound(settings.sound);
  useGame.getState().setMusic(settings.music);
  useGame.getState().setVibration(settings.vibration);
  // 프로필(해금·도감)을 먼저 불러와 제목 화면의 판이 해금 정보를 갖게 함 (02 13.5)
  useGame.setState({ profile: await loadProfile(), history: await loadHistory() });
  const daily = await loadDaily();
  useGame.setState({ daily: daily.results });
  useGame.getState().newGame();
  if (!devOverride) {
    const saved = await loadGame();
    if (saved && isResumable(saved)) {
      useGame.setState({
        state: saved,
        lastEvents: [],
        gains: NO_GAINS,
        // 시드가 다르면 두 저장이 어긋난 것이므로 보통 판으로 봄
        dailyDay: daily.day === saved.seed ? daily.day : null,
      });
    }
  }
} catch (error) {
  failed('저장 불러오기 실패')(error);
}
restoreSpritePack().catch(failed('도트 팩 불러오기 실패'));

if (debugHooks) {
  // 개발 서버에서만: 자동 확인 스크립트가 지금 상태와 봇의 다음 행동을 읽을 수 있게 함
  const { botAction, debugStateFromUrl } = await import('./debug');
  const w = window as unknown as {
    __game: () => unknown;
    __bot: () => unknown;
    __dispatch: (action: Action) => void;
    __speed: () => unknown;
  };
  w.__game = () => useGame.getState().state;
  w.__bot = () => botAction(useGame.getState().state);
  /** 재생을 건너뛰고 바로 행동 (확인 스크립트가 빨리 진행할 때) */
  w.__dispatch = (action) => {
    useGame.getState().skipPlayback();
    useGame.getState().dispatch(action);
    useGame.getState().skipPlayback();
  };
  w.__speed = () => useGame.getState().speed;
  const seed = params.get('seed');
  if (seed !== null && !params.has('debug')) useGame.getState().newGame(Number(seed));
  const debugState = debugStateFromUrl(location.search);
  if (debugState) useGame.setState({ state: debugState, lastEvents: [], gains: NO_GAINS });
}

// 행동 하나가 끝날 때마다 저장 (재생 중인 화면이 아니라 진짜 상태를 저장)
useGame.subscribe((s, prev) => {
  if (s.state !== prev.state) {
    saveGame(s.state).catch(failed('저장 실패'));
  }
  if (s.profile !== prev.profile) {
    saveProfile(s.profile).catch(failed('기록 저장 실패'));
  }
  if (s.history !== prev.history) {
    saveHistory(s.history).catch(failed('판 기록 저장 실패'));
  }
  if (s.daily !== prev.daily || s.dailyDay !== prev.dailyDay) {
    saveDaily({ results: s.daily, day: s.dailyDay }).catch(failed('오늘의 판 저장 실패'));
  }
  if (
    s.speed !== prev.speed ||
    s.seenGuide !== prev.seenGuide ||
    s.sound !== prev.sound ||
    s.music !== prev.music ||
    s.vibration !== prev.vibration
  ) {
    saveSettings({
      speed: s.speed,
      seenGuide: s.seenGuide,
      sound: s.sound,
      music: s.music,
      vibration: s.vibration,
    }).catch(failed('설정 저장 실패'));
  }
  // 처음 전투에 들어가면 하는 법을 한 번 보여 줌
  if (s.state.phase === 'battle' && prev.state.phase !== 'battle' && !s.seenGuide && !devOverride) {
    useGame.setState({ panel: 'guide', seenGuide: true });
  }
});

// 오프라인 실행 (04 T1-8): 웹 배포 빌드에서만 서비스 워커 등록 (APK는 파일이 앱 안에 있음)
if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js');
}

// 배경음악: 첫 터치부터 나오고, 앱이 뒤로 가거나 화면이 꺼지면 멈춤 (02 13.7)
installMusic(window);
if (Capacitor.isNativePlatform()) {
  void App.addListener('appStateChange', ({ isActive }) => setAway(!isActive));
} else {
  document.addEventListener('visibilitychange', () => setAway(document.hidden));
}

// APK: 휴대폰 뒤로 버튼으로 앱이 닫히지 않게, 열린 창만 닫음 (03 9.2)
if (Capacitor.isNativePlatform()) {
  void App.addListener('backButton', () => {
    useGame.getState().closeTop();
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('#root가 없습니다');
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <GameApp />
    </ErrorBoundary>
  </StrictMode>,
);
