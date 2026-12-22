export interface IssuePlaceholderPageProps {
  title: string;
}

/** 보드(W13-05) · 목록(W13-05) · 팀 현황(W13-04)이 채울 자리 화면 */
export function IssuePlaceholderPage({ title }: IssuePlaceholderPageProps) {
  return (
    <section className="flex min-h-full flex-col gap-2 bg-surface-subtle px-8 py-6">
      <h1 className="text-h1 font-semibold text-text">{title}</h1>
      <p className="text-body text-text-secondary">이 화면은 준비 중입니다.</p>
    </section>
  );
}
