import { CirclePause } from 'lucide-react';

/** QA 화면 보류 중(IA-3, 2026-12-08)에 /qa 아래 모든 경로가 보이는 안내 */
export function OnHoldNotice() {
  return (
    <section
      aria-labelledby="on-hold-title"
      className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center"
    >
      <CirclePause aria-hidden className="size-8 text-icon-subtle" />
      <h1 id="on-hold-title" className="text-h2 font-semibold text-text">
        보류된 페이지
      </h1>
      <p className="text-body text-text-secondary">
        QA 화면은 지금 만들지 않고 보류했습니다.
      </p>
    </section>
  );
}
