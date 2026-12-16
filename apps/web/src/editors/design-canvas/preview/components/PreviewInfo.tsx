export interface PreviewInfoProps {
  /** 시작 화면 이름 */
  startName: string;
  /** 지금 화면이 처음부터 몇 번째인지(1부터) */
  step: number;
}

/** 오른쪽 아래 안내(C18): 시작 화면 · 이동 몇 번째 화면 · Esc 닫기 */
export function PreviewInfo({ startName, step }: PreviewInfoProps) {
  return (
    <p className="pointer-events-none absolute right-6 bottom-6 flex flex-col rounded-control bg-text-inverse/10 px-3.5 py-2.5 text-caption">
      <span>
        시작 화면: {startName} · 이동 {step}번째 화면
      </span>
      <span className="text-text-placeholder">Esc 닫기</span>
    </p>
  );
}
