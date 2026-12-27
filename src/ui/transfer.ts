// 기록 코드 (02 22절): 프로필과 판 기록을 글자로 바꾸고 되돌림.
// APK의 웹뷰는 파일 내려받기가 안 되므로, 웹과 휴대폰에서 똑같이 되는 복사·붙여넣기를 씀.
// 모양: "BLUECARD1." + base64url(gzip(JSON)). gzip에 든 검사값(CRC) 덕에 잘리거나 바뀐 코드를 알아챔
import { PROFILE_VERSION, type Profile } from '../core/index';
import { parseDaily, type DailyResult } from './daily';
import { parseHistory, type HistoryEntry } from './history';
import { parseProfile } from './save';
import { renameSavedIds } from './saveRenames';

export interface Records {
  profile: Profile;
  history: HistoryEntry[];
  /** 오늘의 판의 기록 (02 23절) */
  daily: DailyResult[];
}

const PREFIX = 'BLUECARD1.';

export type TransferError = 'notCode' | 'broken' | 'version';

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeRecords({ profile, history, daily }: Records): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ profile, history, daily }));
  let binary = '';
  for (const b of await pipe(json, new CompressionStream('gzip'))) binary += String.fromCharCode(b);
  return PREFIX + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** 코드를 읽음. 앞뒤에 다른 글이 있거나 메신저가 줄을 바꿔 넣었어도 읽고, 못 읽으면 이유를 돌려줌 */
export async function decodeRecords(text: string): Promise<Records | TransferError> {
  const body = /BLUECARD1\.([\w-]+)/.exec(text.replace(/\s+/g, ''))?.[1];
  if (!body) return /BLUECARD\d+\./.test(text) ? 'version' : 'notCode';
  let value: { profile?: { version?: unknown }; history?: unknown; daily?: unknown } | null;
  try {
    const binary = atob(body.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = await pipe(bytes, new DecompressionStream('gzip'));
    value = JSON.parse(new TextDecoder().decode(json)) as typeof value;
  } catch {
    return 'broken';
  }
  if (!value?.profile || typeof value.profile !== 'object') return 'broken';
  if (value.profile.version !== PROFILE_VERSION) return 'version';
  renameSavedIds(value);
  return {
    profile: parseProfile(JSON.stringify(value.profile)),
    history: parseHistory(JSON.stringify(value.history ?? [])),
    daily: parseDaily(value.daily),
  };
}
