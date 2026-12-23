import type { DevDocHead } from '@polaris/schema';
import { CommonDocIcon } from '@/features/dev-docs/common/components/CommonDocIcon';

/** 전용 편집기가 아직 없는 고정 문서의 자리: 종류 아이콘과 안내 */
export function FixedDocPlaceholder({ head }: { head: DevDocHead }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8">
      <span className="flex size-9 items-center justify-center rounded-control bg-accent-subtle [&_svg]:size-5 [&_svg]:text-icon-accent">
        <CommonDocIcon kind={head.kind} />
      </span>
      <p className="text-body text-text-secondary">이 편집기는 준비 중입니다</p>
    </div>
  );
}
