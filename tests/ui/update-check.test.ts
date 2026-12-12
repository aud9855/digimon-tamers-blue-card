// APK 새 버전 알림 (docs/android.md "새 버전 알림")
import { describe, expect, it, vi } from 'vitest';
import {
  LATEST_RELEASE_API,
  checkForUpdate,
  isNewerVersion,
  parseVersion,
} from '../../src/ui/updateCheck';

function fakeFetch(status: number, body: unknown): typeof fetch {
  return vi.fn(async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
}

describe('버전 비교', () => {
  it('v가 있든 없든 세 숫자로 읽음', () => {
    expect(parseVersion('v0.16.0')).toEqual([0, 16, 0]);
    expect(parseVersion('0.16.0')).toEqual([0, 16, 0]);
    expect(parseVersion('0.16')).toBeNull();
    expect(parseVersion('v0.16.0-beta')).toBeNull();
  });

  it('자리마다 숫자로 비교 (0.10.0 > 0.9.9)', () => {
    expect(isNewerVersion('v0.17.0', '0.16.0')).toBe(true);
    expect(isNewerVersion('v0.10.0', '0.9.9')).toBe(true);
    expect(isNewerVersion('v1.0.0', '0.99.99')).toBe(true);
    expect(isNewerVersion('v0.16.0', '0.16.0')).toBe(false);
    expect(isNewerVersion('v0.15.4', '0.16.0')).toBe(false);
    expect(isNewerVersion('nightly', '0.16.0')).toBe(false);
  });
});

describe('최신 릴리스 묻기', () => {
  it('더 높은 태그면 v를 뺀 번호', async () => {
    const f = fakeFetch(200, { tag_name: 'v0.17.0' });
    await expect(checkForUpdate('0.16.0', f)).resolves.toBe('0.17.0');
    expect(f).toHaveBeenCalledWith(LATEST_RELEASE_API, expect.anything());
  });

  it('같거나 낮은 태그면 null', async () => {
    await expect(checkForUpdate('0.16.0', fakeFetch(200, { tag_name: 'v0.16.0' }))).resolves.toBe(
      null,
    );
    await expect(checkForUpdate('0.16.0', fakeFetch(200, { tag_name: 'v0.15.4' }))).resolves.toBe(
      null,
    );
  });

  it('실패·이상한 응답은 조용히 null', async () => {
    await expect(checkForUpdate('0.16.0', fakeFetch(404, {}))).resolves.toBe(null);
    await expect(checkForUpdate('0.16.0', fakeFetch(403, { message: 'rate limit' }))).resolves.toBe(
      null,
    );
    await expect(checkForUpdate('0.16.0', fakeFetch(200, {}))).resolves.toBe(null);
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    await expect(checkForUpdate('0.16.0', offline)).resolves.toBe(null);
  });

  it('로컬·debug 빌드(0.0.0)와 이상한 앱 버전은 묻지 않음', async () => {
    const f = fakeFetch(200, { tag_name: 'v9.9.9' });
    await expect(checkForUpdate('0.0.0', f)).resolves.toBe(null);
    await expect(checkForUpdate('', f)).resolves.toBe(null);
    expect(f).not.toHaveBeenCalled();
  });
});
