// 설정·하는 법·정보 창 (04 T1-7, T1-10)
import { useState, type ReactNode } from 'react';
import {
  importSpritePack,
  packableIds,
  removeSpritePack,
  useSpritePack,
  type ImportResult,
} from '../spritePack';
import type { PlaybackSpeed } from '../playback';
import { canVibrate, playSound, vibrate, type SoundLevel } from '../sound';
import { useGame, type Panel } from '../store';
import { BattleInfoContent } from './BattleInfo';
import { AchievementsContent } from './Achievements';
import { CodexContent } from './Codex';
import { ErrorLogContent } from './ErrorLog';
import { GuideContent } from './Guide';
import { HistoryContent } from './History';
import { InfoContent } from './Info';
import { PileContent } from './PileView';
import { ScrollArea } from './ScrollArea';
import { TransferContent } from './Transfer';
import { PILE_TITLE, type PileKind } from '../pile';

const SPEED_OPTIONS: { value: PlaybackSpeed; label: string }[] = [
  { value: 'normal', label: '보통' },
  { value: 'fast', label: '빠르게' },
  { value: 'off', label: '끄기' },
];

const SOUND_OPTIONS: { value: SoundLevel; label: string }[] = [
  { value: 'high', label: '크게' },
  { value: 'low', label: '작게' },
  { value: 'off', label: '끄기' },
];

export function SettingsButton() {
  const setPanel = useGame((s) => s.setPanel);
  return (
    <button
      type="button"
      data-testid="settings"
      aria-label="설정"
      onClick={() => setPanel('settings')}
      className="-my-3 min-h-11 min-w-11 rounded-lg text-lg text-slate-300 active:bg-slate-800"
    >
      ⚙
    </button>
  );
}

function Modal({
  title,
  children,
  onClose,
  testId,
  page,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  testId: string;
  /** 보고 있는 쪽. 바뀌면 앞 쪽에서 내린 만큼을 버리고 맨 위부터 보임 */
  page: string;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4"
      style={{
        // 상태 표시줄·홈 막대(안전 영역) 밖에 창이 오게
        paddingTop: 'calc(env(safe-area-inset-top) + 1.5rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)',
      }}
      data-testid={testId}
    >
      <div className="flex max-h-full w-full max-w-sm flex-col rounded-2xl bg-slate-900">
        <h2 className="px-5 pt-5 text-lg font-black">{title}</h2>
        <ScrollArea key={page} className="px-5 pt-3">
          {children}
        </ScrollArea>
        <div className="p-5 pt-3">
          <button
            type="button"
            data-testid="panel-close"
            onClick={onClose}
            className="min-h-11 w-full rounded-lg bg-slate-700 font-bold active:bg-slate-600"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

/** 크게·작게·끄기 단추 줄 */
function LevelButtons({
  kind,
  value,
  onPick,
}: {
  kind: 'sound' | 'music';
  value: SoundLevel;
  onPick: (level: SoundLevel) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {SOUND_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          {...{ [`data-${kind}`]: o.value }}
          onClick={() => onPick(o.value)}
          className={`min-h-11 rounded-lg text-sm font-bold ${
            value === o.value ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SettingsContent({ open }: { open: (panel: Panel) => void }) {
  const speed = useGame((s) => s.speed);
  const setSpeed = useGame((s) => s.setSpeed);
  const sound = useGame((s) => s.sound);
  const setSound = useGame((s) => s.setSound);
  const music = useGame((s) => s.music);
  const setMusic = useGame((s) => s.setMusic);
  const vibration = useGame((s) => s.vibration);
  const setVibration = useGame((s) => s.setVibration);
  const phase = useGame((s) => s.state.phase);
  const newGame = useGame((s) => s.newGame);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const inRun = phase !== 'title' && phase !== 'runWon' && phase !== 'runLost';

  return (
    <>
      <p className="mb-2 text-sm text-slate-400">전투 연출</p>
      <div className="grid grid-cols-3 gap-2">
        {SPEED_OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            data-speed={o.value}
            onClick={() => setSpeed(o.value)}
            className={`min-h-11 rounded-lg text-sm font-bold ${
              speed === o.value ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      <p className="mt-4 mb-2 text-sm text-slate-400">효과음</p>
      <LevelButtons
        kind="sound"
        value={sound}
        onPick={(level) => {
          setSound(level);
          playSound('cardGain'); // 고른 크기를 바로 들려줌
        }}
      />

      <p className="mt-4 mb-2 text-sm text-slate-400">배경음악 (판을 하는 동안)</p>
      <LevelButtons kind="music" value={music} onPick={setMusic} />

      {canVibrate() && (
        <>
          <p className="mt-4 mb-2 text-sm text-slate-400">진동 (휴대폰)</p>
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map((on) => (
              <button
                key={String(on)}
                type="button"
                data-vibration={on ? 'on' : 'off'}
                onClick={() => {
                  setVibration(on);
                  vibrate('hurt'); // 켜면 바로 느껴 보게
                }}
                className={`min-h-11 rounded-lg text-sm font-bold ${
                  vibration === on ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {on ? '켜기' : '끄기'}
              </button>
            ))}
          </div>
        </>
      )}

      <SpritePackSection />

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          data-testid="open-codex"
          onClick={() => open('codex')}
          className="min-h-11 rounded-lg bg-slate-800 text-sm font-bold active:bg-slate-700"
        >
          도감
        </button>
        <button
          type="button"
          data-testid="open-achievements"
          onClick={() => open('achievements')}
          className="min-h-11 rounded-lg bg-slate-800 text-sm font-bold active:bg-slate-700"
        >
          업적
        </button>
        <button
          type="button"
          data-testid="open-history"
          onClick={() => open('history')}
          className="min-h-11 rounded-lg bg-slate-800 text-sm font-bold active:bg-slate-700"
        >
          판 기록
        </button>
        <button
          type="button"
          data-testid="open-guide"
          onClick={() => open('guide')}
          className="min-h-11 rounded-lg bg-slate-800 text-sm font-bold active:bg-slate-700"
        >
          하는 법
        </button>
        <button
          type="button"
          data-testid="open-transfer"
          onClick={() => open('transfer')}
          className="min-h-11 rounded-lg bg-slate-800 text-sm font-bold active:bg-slate-700"
        >
          기록 옮기기
        </button>
        <button
          type="button"
          data-testid="open-info"
          onClick={() => open('info')}
          className="min-h-11 rounded-lg bg-slate-800 text-sm font-bold active:bg-slate-700"
        >
          정보·저작권
        </button>
        <button
          type="button"
          data-testid="open-errors"
          onClick={() => open('errors')}
          className="col-span-2 min-h-11 rounded-lg bg-slate-800 text-sm font-bold active:bg-slate-700"
        >
          오류 기록
        </button>
      </div>

      {inRun && (
        <>
          <p className="mt-5 mb-2 text-sm text-slate-400">이번 판</p>
          <button
            type="button"
            data-testid="quit-run"
            onClick={() => {
              if (!confirmQuit) return setConfirmQuit(true);
              newGame();
            }}
            className="min-h-11 w-full rounded-lg bg-rose-900 text-sm font-bold text-rose-100 active:bg-rose-800"
          >
            {confirmQuit ? '정말 포기할까요? 한 번 더 누르면 처음으로' : '포기하고 처음으로'}
          </button>
        </>
      )}

      <p className="mt-5 text-xs text-slate-500">진행 상황은 행동할 때마다 이 기기에 저장됩니다.</p>
    </>
  );
}

/** 도트 팩 (04 P1): 이 기기에만 저장되는 그림 파일로 디지몬 도트를 바꿈 */
function SpritePackSection() {
  const count = useSpritePack((s) => Object.keys(s.urls).length);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const total = packableIds().length;
  return (
    <>
      <p className="mt-4 mb-1 text-sm text-slate-400">도트 팩 (이 기기에만)</p>
      <p className="mb-2 text-xs text-slate-500">
        디지몬 id 이름의 PNG·GIF 파일(예: guilmon.png)을 고르면 그 디지몬을 그 그림으로 그립니다.
        파일은 이 기기에만 저장되고 어디에도 올라가지 않습니다.
      </p>
      <label
        className={`flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg text-sm font-bold ${
          busy ? 'bg-slate-700 text-slate-400' : 'bg-sky-700 text-white active:bg-sky-600'
        }`}
      >
        {busy ? '불러오는 중…' : '그림 파일 고르기'}
        <input
          id="sprite-pack-input"
          data-testid="sprite-pack-input"
          type="file"
          accept="image/png,image/gif,image/webp"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            const files = [...(e.currentTarget.files ?? [])];
            e.currentTarget.value = '';
            if (files.length === 0) return;
            setBusy(true);
            try {
              setResult(await importSpritePack(files));
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
        <span data-testid="sprite-pack-count">
          적용됨 {count} / {total}
        </span>
        {count > 0 && (
          <button
            type="button"
            data-testid="sprite-pack-clear"
            onClick={async () => {
              await removeSpritePack();
              setResult(null);
            }}
            className="min-h-9 rounded-lg bg-slate-800 px-3 font-bold text-slate-300 active:bg-slate-700"
          >
            도트 팩 지우기
          </button>
        )}
      </div>
      {result && (
        <p className="mt-1 text-xs text-slate-400" data-testid="sprite-pack-result">
          {result.added.length}개 적용
          {result.ignored.length > 0 &&
            ` · 이름이 맞지 않거나 그림이 아니라 뺀 파일 ${result.ignored.length}개 (${result.ignored.slice(0, 3).join(', ')}${result.ignored.length > 3 ? ' …' : ''})`}
        </p>
      )}
    </>
  );
}

const TITLES: Record<Panel, string> = {
  settings: '설정',
  guide: '하는 법',
  info: '정보',
  codex: '도감',
  achievements: '업적',
  history: '판 기록',
  transfer: '기록 옮기기',
  errors: '오류 기록',
  battleInfo: '전투 정보',
  ...PILE_TITLE,
};

function isPilePanel(panel: Panel): panel is PileKind {
  return panel in PILE_TITLE;
}

export function PanelHost() {
  const panel = useGame((s) => s.panel);
  const setPanel = useGame((s) => s.setPanel);
  const historyId = useGame((s) => s.historyId);
  if (!panel) return null;
  const close = () => setPanel(null);
  return (
    <Modal
      title={TITLES[panel]}
      onClose={close}
      testId={`${panel}-panel`}
      page={`${panel}:${historyId ?? ''}`}
    >
      {panel === 'settings' && <SettingsContent open={setPanel} />}
      {panel === 'guide' && <GuideContent />}
      {panel === 'info' && <InfoContent />}
      {panel === 'codex' && <CodexContent />}
      {panel === 'achievements' && <AchievementsContent />}
      {panel === 'history' && <HistoryContent />}
      {panel === 'transfer' && <TransferContent />}
      {panel === 'errors' && <ErrorLogContent />}
      {panel === 'battleInfo' && <BattleInfoContent />}
      {isPilePanel(panel) && <PileContent kind={panel} />}
    </Modal>
  );
}
