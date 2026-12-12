// APK 새 버전 알림 (docs/android.md "새 버전 알림")
// 앱(APK)은 서비스 워커가 없어 새 버전이 나와도 모르므로, 시작할 때 GitHub 최신 릴리스를 한 번 물어본다.
// 실패(오프라인, 시간 초과, 요청 한도)는 조용히 넘긴다. 웹판은 서비스 워커가 새 파일을 받으므로 묻지 않는다.
import { useEffect, useState } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** 공개 저장소라 토큰 없이 조회된다. 초안·프리릴리스는 latest에 잡히지 않는다. */
export const LATEST_RELEASE_API =
  'https://api.github.com/repos/aud9855/digimon-tamers-blue-card/releases/latest';
const TIMEOUT_MS = 4000;

type Version = readonly [number, number, number];

/** "v0.16.0"·"0.16.0" → [0, 16, 0]. 형식이 다르면 null */
export function parseVersion(text: string): Version | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** latest가 current보다 높으면 true. 둘 중 하나라도 형식이 다르면 false */
export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  const [a0, a1, a2] = a;
  const [b0, b1, b2] = b;
  if (a0 !== b0) return a0 > b0;
  if (a1 !== b1) return a1 > b1;
  return a2 > b2;
}

/** 새 버전이 있으면 "0.17.0"처럼 v를 뺀 번호, 없거나 알 수 없으면 null */
export async function checkForUpdate(
  current: string,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  // 로컬·debug 빌드는 버전 이름이 0.0.0이라 늘 알림이 뜨므로 묻지 않는다
  if (!parseVersion(current) || current === '0.0.0') return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: abort.signal,
    });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    const tag =
      body && typeof body === 'object' && 'tag_name' in body ? String(body.tag_name) : '';
    return isNewerVersion(tag, current) ? tag.replace(/^v/, '') : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// 한 번 실행에 한 번만 묻는다 (타이틀 화면에 여러 번 돌아와도)
let pending: Promise<string | null> | null = null;
let dismissed = false;

async function nativeCheck(): Promise<string | null> {
  const info = await App.getInfo();
  return checkForUpdate(info.version);
}

/** 타이틀 화면용: 앱(APK)에서 새 버전 번호, 없으면 null. dismiss()로 이번 실행 동안 숨김 */
export function useUpdateNotice(): { latest: string | null; dismiss: () => void } {
  const [latest, setLatest] = useState<string | null>(null);
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || dismissed) return;
    pending ??= nativeCheck().catch(() => null);
    let alive = true;
    void pending.then((v) => {
      if (alive && !dismissed) setLatest(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  return {
    latest,
    dismiss: () => {
      dismissed = true;
      setLatest(null);
    },
  };
}
