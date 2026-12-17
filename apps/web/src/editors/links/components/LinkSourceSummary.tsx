export interface LinkSourceSummaryProps {
  /** 항목 유형("IA 항목" · "흐름 단계" …) */
  kind: string;
  name: string;
}

/** 연결 절 맨 위 출발 항목 한 줄(C02 · C04): 유형 · 이름 */
export function LinkSourceSummary({ kind, name }: LinkSourceSummaryProps) {
  return (
    <div className="flex flex-col gap-1 border-b border-border-subtle px-4 py-3">
      <p className="text-caption text-text-tertiary">{kind}</p>
      <p className="text-body font-semibold">{name}</p>
    </div>
  );
}
