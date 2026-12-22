import { useTopBarCrumbs } from '@/features/app-shell';

const PENDING = '준비 중';

export interface QaPendingPageProps {
  title: string;
  crumbs?: readonly string[];
}

/** 아직 없는 QA 화면 자리이며 머리와 준비 중 안내 */
export function QaPendingPage({ title, crumbs = [] }: QaPendingPageProps) {
  useTopBarCrumbs(crumbs);
  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="border-b border-border-subtle bg-surface px-8 py-5">
        <h1 className="text-h1 font-semibold text-text">{title}</h1>
      </header>
      <p className="px-8 py-16 text-center text-body-sm text-text-tertiary">
        {PENDING}
      </p>
    </div>
  );
}
