// 오류 기록 (03 9.4): 앱에서 난 오류를 이 기기에만 적어 두고, 사용자가 복사해 알릴 수 있게 함.
// IndexedDB가 아니라 localStorage에 적음: 게임 저장이 고장 났을 때도 남고, 앱이 바로 멈춰도 적힌 뒤임
import { version } from '../../package.json';

/** 어디서 난 오류인지 */
export type ErrorSource = 'boot' | 'screen' | 'script' | 'promise' | 'save';

export interface LoggedError {
  /** 마지막으로 난 때 (ms) */
  at: number;
  /** 같은 오류가 난 횟수 */
  count: number;
  /** 게임 버전 */
  version: string;
  source: ErrorSource;
  message: string;
  stack: string;
  /** 그때의 판 (국면, 테이머, 막, 시드 등) */
  context: string;
}

export const ERROR_LOG_KEY = 'blue-card-errors';
export const MAX_ERRORS = 20;
const MAX_MESSAGE = 300;
const MAX_STACK = 1500;
const SOURCES: ErrorSource[] = ['boot', 'screen', 'script', 'promise', 'save'];
const SOURCE_LABEL: Record<ErrorSource, string> = {
  boot: '시작',
  screen: '화면',
  script: '동작',
  promise: '기다리던 일',
  save: '저장',
};
export const errorSourceLabel = (source: ErrorSource): string => SOURCE_LABEL[source];

/** 게임이 잘못되어서가 아니라 브라우저가 늘 내는 알림 */
const HARMLESS = /^ResizeObserver loop/;

let describeContext: () => string = () => '';
/** 오류가 났을 때 그때의 판을 글로 적는 함수를 정함 (store를 여기서 불러오면 서로 물리므로) */
export function setErrorContext(describe: () => string): void {
  describeContext = describe;
}

function safeContext(): string {
  try {
    return describeContext();
  } catch {
    return '';
  }
}

/** 주소는 파일 이름만 남김 (주소에 붙은 값이 기록에 들어가지 않게) */
function shortenUrls(text: string): string {
  return text.replace(/\b[a-z][a-z-]*:\/\/[^\s()]*/gi, (url) => {
    const position = /(:\d+){1,2}$/.exec(url)?.[0] ?? '';
    const path = url.slice(0, url.length - position.length).split(/[?#]/)[0] ?? '';
    return `${path.split('/').pop() ?? ''}${position}`;
  });
}

function textOf(value: unknown): { message: string; stack: string } {
  if (value instanceof Error) {
    return { message: `${value.name}: ${value.message}`, stack: value.stack ?? '' };
  }
  return { message: String(value ?? '알 수 없는 오류'), stack: '' };
}

function isEntry(value: unknown): value is LoggedError {
  const e = value as Partial<LoggedError> | null;
  return (
    typeof e === 'object' &&
    e !== null &&
    Number.isFinite(e.at) &&
    Number.isFinite(e.count) &&
    SOURCES.includes(e.source as ErrorSource) &&
    [e.version, e.message, e.stack, e.context].every((t) => typeof t === 'string')
  );
}

/** 적어 둔 오류. 최근 것부터. 읽지 못하면 빈 목록 */
export function readErrors(): LoggedError[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(ERROR_LOG_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(isEntry).slice(0, MAX_ERRORS) : [];
  } catch {
    return [];
  }
}

export function clearErrors(): void {
  try {
    localStorage.removeItem(ERROR_LOG_KEY);
  } catch {
    // 저장 칸을 못 여는 브라우저: 적힌 것도 없음
  }
}

/** 오류 하나를 적음. 같은 오류는 횟수만 늘림. 이 함수는 예외를 내지 않음 */
export function recordError(source: ErrorSource, error: unknown, note = ''): void {
  try {
    const { message: raw, stack } = textOf(error);
    if (HARMLESS.test(raw)) return;
    const message = shortenUrls(note ? `${note}: ${raw}` : raw).slice(0, MAX_MESSAGE);
    const all = readErrors();
    const same = all.find(
      (e) => e.source === source && e.message === message && e.version === version,
    );
    const entry: LoggedError = {
      at: Date.now(),
      count: (same?.count ?? 0) + 1,
      version,
      source,
      message,
      stack: shortenUrls(stack).slice(0, MAX_STACK),
      context: safeContext(),
    };
    const next = [entry, ...all.filter((e) => e !== same)].slice(0, MAX_ERRORS);
    localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(next));
  } catch {
    // 적지 못해도 게임은 계속함
  }
}

/** 화면이 잡지 못한 오류를 모두 적음. 앱을 켤 때 한 번 부름 */
export function installErrorLog(target: Window): void {
  // index.html이 이 파일보다 먼저 받아 둔 오류
  const boot = (target as { __bootError?: unknown }).__bootError;
  if (boot) recordError('boot', boot);
  target.addEventListener('error', (e) => recordError('script', e.error ?? e.message));
  target.addEventListener('unhandledrejection', (e) => recordError('promise', e.reason));
}

export function formatErrorTime(at: number): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** 복사할 글 */
export function formatErrors(errors: readonly LoggedError[], device: string): string {
  const head = `블루 카드 오류 기록 (지금 버전 ${version})\n기기: ${device}`;
  const blocks = errors.map((e, i) =>
    [
      `#${i + 1} ${formatErrorTime(e.at)} v${e.version} [${SOURCE_LABEL[e.source]}] ${e.count}번`,
      e.message,
      e.context && `판: ${e.context}`,
      e.stack,
    ]
      .filter(Boolean)
      .join('\n'),
  );
  return [head, ...blocks].join('\n\n');
}
