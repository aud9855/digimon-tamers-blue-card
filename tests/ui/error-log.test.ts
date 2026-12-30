// 오류 기록 (03 9.4)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearErrors,
  ERROR_LOG_KEY,
  formatErrors,
  installErrorLog,
  MAX_ERRORS,
  readErrors,
  recordError,
  setErrorContext,
} from '../../src/ui/errorLog';
import { version } from '../../package.json';

function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  } as Storage;
}

beforeEach(() => vi.stubGlobal('localStorage', fakeStorage()));
afterEach(() => {
  setErrorContext(() => '');
  vi.unstubAllGlobals();
});

describe('오류 적기', () => {
  it('메시지·버전·그때의 판을 적고, 최근 것이 앞에 옴', () => {
    setErrorContext(() => 'battle, 시드 7');
    recordError('script', new TypeError('첫째'));
    recordError('save', '둘째', '저장 실패');
    const [b, a] = readErrors();
    expect(a).toMatchObject({
      source: 'script',
      message: 'TypeError: 첫째',
      version,
      count: 1,
      context: 'battle, 시드 7',
    });
    expect(a?.stack).toContain('첫째');
    expect(b).toMatchObject({ source: 'save', message: '저장 실패: 둘째', stack: '' });
  });

  it('같은 오류는 횟수만 늘고 맨 앞으로', () => {
    recordError('script', 'A');
    recordError('script', 'B');
    recordError('script', 'A');
    expect(readErrors().map((e) => [e.message, e.count])).toEqual([
      ['A', 2],
      ['B', 1],
    ]);
  });

  it(`최근 ${MAX_ERRORS}가지까지, 긴 글은 자름`, () => {
    for (let i = 0; i < MAX_ERRORS + 5; i++) recordError('script', `오류 ${i}`);
    expect(readErrors()).toHaveLength(MAX_ERRORS);
    expect(readErrors()[0]?.message).toBe(`오류 ${MAX_ERRORS + 4}`);
    recordError('script', 'ㄱ'.repeat(5000));
    expect(readErrors()[0]?.message.length).toBeLessThanOrEqual(300);
  });

  it('주소는 파일 이름과 줄·칸만 남김', () => {
    const error = new Error('https://example.com/a/b.json?key=secret 를 못 받음');
    error.stack = 'Error\n    at f (https://localhost/assets/index-x1.js?r=123:12:345)';
    recordError('promise', error);
    const [e] = readErrors();
    expect(e?.message).toBe('Error: b.json 를 못 받음');
    expect(e?.stack).toContain('at f (index-x1.js:12:345)');
    expect(JSON.stringify(e)).not.toMatch(/secret|example\.com|r=123/);
  });

  it('브라우저가 늘 내는 알림은 적지 않음', () => {
    recordError('script', 'ResizeObserver loop completed with undelivered notifications.');
    expect(readErrors()).toEqual([]);
  });

  it('깨진 기록이나 못 쓰는 저장 칸에서도 예외를 내지 않음', () => {
    localStorage.setItem(ERROR_LOG_KEY, '{"깨짐');
    expect(readErrors()).toEqual([]);
    localStorage.setItem(ERROR_LOG_KEY, JSON.stringify([null, { at: 1 }, 'x']));
    expect(readErrors()).toEqual([]);
    setErrorContext(() => {
      throw new Error('판을 못 읽음');
    });
    recordError('script', '그래도 적힘');
    expect(readErrors()[0]).toMatchObject({ message: '그래도 적힘', context: '' });
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('막힘');
      },
      setItem: () => {
        throw new Error('막힘');
      },
    });
    expect(() => recordError('script', 'A')).not.toThrow();
    expect(readErrors()).toEqual([]);
    vi.unstubAllGlobals(); // localStorage가 아예 없는 곳
    expect(() => recordError('script', 'A')).not.toThrow();
    expect(() => clearErrors()).not.toThrow();
  });
});

describe('켜기와 복사할 글', () => {
  it('잡히지 않은 오류와 거절된 Promise, 시작할 때의 오류를 적음', () => {
    const target = new EventTarget() as EventTarget & { __bootError?: string };
    target.__bootError = '파일을 받지 못함: https://x.test/main.js';
    installErrorLog(target as unknown as Window);
    target.dispatchEvent(Object.assign(new Event('error'), { error: new Error('터짐') }));
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: '거절' }));
    expect(readErrors().map((e) => [e.source, e.message])).toEqual([
      ['promise', '거절'],
      ['script', 'Error: 터짐'],
      ['boot', '파일을 받지 못함: main.js'],
    ]);
  });

  it('복사할 글에 기기·버전·횟수·판이 들어가고, 지우면 비워짐', () => {
    setErrorContext(() => 'map, 시드 3');
    recordError('screen', 'A');
    recordError('screen', 'A');
    const text = formatErrors(readErrors(), '시험 기기');
    for (const part of ['시험 기기', `v${version}`, '[화면] 2번', '판: map, 시드 3']) {
      expect(text).toContain(part);
    }
    clearErrors();
    expect(readErrors()).toEqual([]);
  });
});
