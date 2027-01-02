// 스크롤되는 칸: 아래에 내용이 더 있으면 알려 줌 (03 9.2)
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { scrollMotion } from '../scrollMotion';

/** 이만큼도 안 남았으면 다 본 것으로 침 (px). 내용 아래 여백 정도 */
const END_GAP = 24;

/** 남은 높이를 채우는 스크롤 칸. 줄 사이에서 깔끔하게 잘리면 더 있는 줄 모르므로 아래에 표시를 띄움 */
export function ScrollArea({
  children,
  className = '',
}: {
  children: ReactNode;
  /** 내용 칸의 배치 */
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const box = scroller.current;
    const inner = content.current;
    if (!box || !inner) return;
    const check = () => setMore(box.scrollHeight - box.clientHeight - box.scrollTop > END_GAP);
    check();
    box.addEventListener('scroll', check, { passive: true });
    // 칸이나 내용의 크기가 바뀔 때 (화면 돌리기, 펼치기)
    const observer = new ResizeObserver(check);
    observer.observe(box);
    observer.observe(inner);
    return () => {
      box.removeEventListener('scroll', check);
      observer.disconnect();
    };
  }, []);

  const pageDown = () => {
    const box = scroller.current;
    box?.scrollBy({ top: box.clientHeight * 0.8, behavior: scrollMotion() });
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scroller} data-testid="scroll-area" className="min-h-0 flex-1 overflow-y-auto">
        <div ref={content} className={className}>
          {children}
        </div>
      </div>
      {more && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-slate-950/90 to-transparent pt-4">
          {/* 뒤의 카드를 잘못 누르지 않게, 누르면 한 화면 내려감 */}
          <button
            type="button"
            data-testid="scroll-more"
            onClick={pageDown}
            className="pointer-events-auto flex min-h-11 items-center px-3"
          >
            <span className="rounded-full bg-sky-950 px-3 py-1 text-xs font-bold text-sky-200 ring-1 ring-sky-400/60">
              아래에 더 있음 <span aria-hidden>▾</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
