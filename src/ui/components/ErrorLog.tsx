// 오류 기록 창 (03 9.4): 이 기기에 적어 둔 오류를 보고 복사하거나 지움
import { useRef, useState } from 'react';
import {
  clearErrors,
  errorSourceLabel,
  formatErrors,
  formatErrorTime,
  readErrors,
} from '../errorLog';

/** 적어 둔 오류를 복사함. 됐는지 돌려줌 */
export async function copyErrors(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(formatErrors(readErrors(), navigator.userAgent));
    return true;
  } catch {
    return false;
  }
}

export function ErrorLogContent() {
  const [errors, setErrors] = useState(readErrors);
  const [note, setNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  const copy = async () => {
    if (await copyErrors()) return setNote('복사했습니다. 메모나 메신저에 붙여넣으세요.');
    box.current?.focus();
    box.current?.select();
    setNote('자동으로 복사하지 못했습니다. 선택된 글자를 길게 눌러 복사해 주세요.');
  };

  return (
    <div className="text-sm break-keep" data-testid="errors">
      <p className="text-slate-300">
        게임에서 난 오류를 최근 20가지까지 이 기기에만 적어 둡니다. 어디에도 보내지 않으니, 알리고
        싶을 때 복사해 주세요.
      </p>
      {errors.length === 0 ? (
        <p className="py-6 text-center text-slate-400" data-testid="errors-empty">
          적힌 오류가 없습니다
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-2">
            {errors.map((e) => (
              <li
                key={`${e.source}|${e.version}|${e.message}`}
                data-error-entry={e.source}
                className="rounded-lg bg-slate-950 p-2"
              >
                <p className="text-xs text-slate-400">
                  {formatErrorTime(e.at)} · {errorSourceLabel(e.source)} · v{e.version}
                  {e.count > 1 && ` · ${e.count}번`}
                </p>
                <p className="mt-0.5 text-xs break-all text-rose-200">{e.message}</p>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 mb-2 font-bold">복사할 글</h3>
          <textarea
            ref={box}
            readOnly
            rows={4}
            value={formatErrors(errors, navigator.userAgent)}
            aria-label="복사할 오류 기록"
            data-testid="errors-text"
            className="block w-full resize-none rounded-lg bg-slate-950 p-2 font-mono text-xs break-all text-slate-200 select-text"
          />
          <p className="mt-1 text-xs text-slate-400">
            기기 종류, 브라우저 버전, 그때 하던 판의 시드가 함께 들어 있습니다.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="errors-copy"
              onClick={() => void copy()}
              className="min-h-11 rounded-lg bg-sky-700 font-bold text-white active:bg-sky-600"
            >
              복사
            </button>
            <button
              type="button"
              data-testid="errors-clear"
              onClick={() => {
                if (!confirmClear) return setConfirmClear(true);
                clearErrors();
                setErrors([]);
              }}
              className="min-h-11 rounded-lg bg-slate-800 font-bold text-slate-300 active:bg-slate-700"
            >
              {confirmClear ? '한 번 더 누르면 지움' : '지우기'}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-400" role="status" data-testid="errors-note">
            {note}
          </p>
        </>
      )}
    </div>
  );
}
