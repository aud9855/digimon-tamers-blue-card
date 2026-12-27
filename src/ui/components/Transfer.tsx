// 기록 옮기기 창 (02 22절): 기록 코드를 복사하고, 붙여넣은 코드를 이 기기의 기록에 합침
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store';
import { decodeRecords, encodeRecords, type TransferError } from '../transfer';

const ERRORS: Record<TransferError, string> = {
  notCode: '기록 코드가 아닙니다. BLUECARD로 시작하는 글자를 모두 붙여넣어 주세요.',
  broken: '코드가 잘렸거나 바뀌었습니다. 처음부터 끝까지 다시 복사해 주세요.',
  version: '이 버전에서 읽을 수 없는 코드입니다. 두 기기의 게임을 모두 업데이트해 주세요.',
};

// 화면 전체가 글자 선택을 막으므로 여기서는 풀어 줌 (길게 눌러 복사·붙여넣기)
const BOX =
  'block w-full resize-none rounded-lg bg-slate-950 p-2 font-mono text-xs break-all text-slate-200 select-text';

export function TransferContent() {
  return (
    <div className="text-sm break-keep" data-testid="transfer">
      <p className="text-slate-300">
        판 기록, 오늘의 판, 해금, 도감, 업적, 꾸미기를 글자로 된 코드로 옮깁니다. 하던 판과 설정은
        옮기지 않습니다.
      </p>
      <Export />
      <Import />
    </div>
  );
}

function Export() {
  const profile = useGame((s) => s.profile);
  const history = useGame((s) => s.history);
  const daily = useGame((s) => s.daily);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);

  // 누르기 전에 만들어 둠: 복사는 누른 바로 그때만 허락됨
  useEffect(() => {
    let live = true;
    encodeRecords({ profile, history, daily }).then(
      (made) => live && setCode(made),
      () => live && setNote('이 기기에서는 코드를 만들 수 없습니다.'),
    );
    return () => {
      live = false;
    };
  }, [profile, history, daily]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setNote('복사했습니다. 다른 기기로 보내거나 메모에 붙여넣어 두세요.');
    } catch {
      box.current?.focus();
      box.current?.select();
      setNote('자동으로 복사하지 못했습니다. 선택된 글자를 길게 눌러 복사해 주세요.');
    }
  };

  return (
    <section className="mt-4">
      <h3 className="mb-2 font-bold">내보내기</h3>
      <textarea
        ref={box}
        readOnly
        rows={3}
        value={code}
        aria-label="내 기록 코드"
        data-testid="transfer-code"
        className={BOX}
      />
      <button
        type="button"
        data-testid="transfer-copy"
        disabled={!code}
        onClick={copy}
        className="mt-2 min-h-11 w-full rounded-lg bg-sky-700 font-bold text-white active:bg-sky-600 disabled:bg-slate-700 disabled:text-slate-400"
      >
        코드 복사
      </button>
      <p className="mt-1 text-xs text-slate-400" role="status" data-testid="transfer-copy-note">
        {note}
      </p>
    </section>
  );
}

function Import() {
  const importRecords = useGame((s) => s.importRecords);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null);

  const run = async () => {
    setBusy(true);
    const read = await decodeRecords(text);
    setBusy(false);
    if (typeof read === 'string') return setResult({ ok: false, lines: [ERRORS[read]] });
    setResult({ ok: true, lines: importRecords(read) });
    setText('');
  };

  return (
    <section className="mt-4">
      <h3 className="mb-2 font-bold">가져오기</h3>
      <textarea
        rows={3}
        value={text}
        onChange={(e) => {
          setText(e.currentTarget.value);
          setResult(null);
        }}
        placeholder="다른 기기에서 복사한 코드를 붙여넣기"
        aria-label="가져올 기록 코드"
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
        data-testid="transfer-input"
        className={BOX}
      />
      <button
        type="button"
        data-testid="transfer-import"
        disabled={busy || text.trim() === ''}
        onClick={run}
        className="mt-2 min-h-11 w-full rounded-lg bg-sky-700 font-bold text-white active:bg-sky-600 disabled:bg-slate-700 disabled:text-slate-400"
      >
        이 기기의 기록에 합치기
      </button>
      {result && (
        <ul
          role="status"
          data-testid="transfer-result"
          className={`mt-2 text-xs ${result.ok ? 'text-emerald-300' : 'text-rose-300'}`}
        >
          {result.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-400">
        이 기기의 기록은 지워지지 않고, 같은 코드를 여러 번 넣어도 괜찮습니다. 테이머별 판 수는
        더하지 않고 많은 쪽을 남깁니다.
      </p>
    </section>
  );
}
