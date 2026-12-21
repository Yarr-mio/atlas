import type { DevDocHead } from '@polaris/schema';
import { CommonDocIcon } from '@/features/dev-docs/common/components/CommonDocIcon';

export interface FixedDocBodyProps {
  head: DevDocHead;
}

/**
 * 고정 문서(API 명세 · ERD · 아키텍처 개요 · 환경 · 배포)의 본문 자리: 종류 아이콘과 빈 상태.
 * 문서 머리 · 속성 패널(담당, D-15)은 다른 문서와 같다. 전용 편집기는 W11-2가 이 자리를 채운다(본문은 head.documents.structured)
 */
export function FixedDocBody({ head }: FixedDocBodyProps) {
  return (
    <section
      aria-label="본문"
      data-document-id={head.documents.structured ?? undefined}
      className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-8"
    >
      <span className="flex size-9 items-center justify-center rounded-control bg-accent-subtle [&_svg]:size-5 [&_svg]:text-icon-accent">
        <CommonDocIcon kind={head.kind} />
      </span>
      <p className="text-body text-text-secondary">이 편집기는 준비 중입니다</p>
    </section>
  );
}
