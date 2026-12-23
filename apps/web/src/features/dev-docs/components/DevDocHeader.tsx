import { type DevDocHead, isFixedDevDocKind } from '@polaris/schema';
import { FileText } from 'lucide-react';
import type { ReactNode } from 'react';
import { DevDocMenu, LinksPendingNotice } from '@/features/dev-docs/manage';
import type { DevDocTarget } from '@/features/dev-docs/manage/hooks/use-rename-dev-doc';
import { DevDocStatusChip } from '@/features/dev-docs/properties';
import { cx } from '@/ui';

export interface DevDocHeaderProps {
  head: DevDocHead;
  target: DevDocTarget;
  /** 제목 아래 밑줄 탭(사람용 · AI용). 고정 · 공통 자유 문서는 없다 */
  tabs?: ReactNode;
}

/**
 * 문서 머리(D01 · D1): 문서 아이콘 · 파일명 · 상태 칩 · `⋯` 메뉴, 못 고친 링크 안내, 그 아래 사람용 · AI용 밑줄 탭.
 * 경로는 상단 바(D2), 레포 · 브랜치는 속성 패널에 있다. 고정 문서는 메뉴가 없다(W11 결정 4)
 */
export function DevDocHeader({ head, target, tabs }: DevDocHeaderProps) {
  return (
    <header
      className={cx(
        'flex flex-col gap-3 border-b border-border-subtle bg-surface px-8 pt-6',
        !tabs && 'pb-5',
      )}
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-subtle text-icon-accent [&_svg]:size-5">
          <FileText aria-hidden />
        </span>
        <h1 className="min-w-0 flex-1 text-h1 font-semibold break-all text-text">
          {head.fileName}
        </h1>
        <DevDocStatusChip {...target} />
        {!isFixedDevDocKind(head.kind) && (
          <DevDocMenu target={target} head={head} />
        )}
      </div>
      {head.linksPending && (
        <LinksPendingNotice target={target} title={head.title} />
      )}
      {tabs}
    </header>
  );
}
