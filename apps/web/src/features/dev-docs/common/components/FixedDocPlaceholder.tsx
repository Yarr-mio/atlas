import type { DevDocHead } from '@polaris/schema';
import { CommonDocIcon } from '@/features/dev-docs/common/components/CommonDocIcon';

export interface FixedDocPlaceholderProps {
  head: DevDocHead;
}

/**
 * 고정 문서(API 명세 · ERD · 아키텍처 개요 · 환경 · 배포) 화면: 종류 아이콘 · 이름 머리와 빈 상태.
 * 전용 편집기는 W11-2가 이 자리를 채운다(본문은 head.documents.structured)
 */
export function FixedDocPlaceholder({ head }: FixedDocPlaceholderProps) {
  return (
    <article className="flex min-h-full flex-col bg-surface">
      <header className="flex items-center gap-3 border-b border-border-subtle px-8 pt-6 pb-4">
        <span className="flex size-9 items-center justify-center rounded-control bg-accent-subtle text-icon-accent [&_svg]:size-5 [&_svg]:text-icon-accent">
          <CommonDocIcon kind={head.kind} />
        </span>
        <h1 className="text-h1 font-semibold break-all text-text">
          {head.title}
        </h1>
      </header>
      <section
        aria-label="본문"
        data-document-id={head.documents.structured ?? undefined}
        className="flex flex-1 items-center justify-center p-8"
      >
        <p className="text-body text-text-secondary">
          이 편집기는 준비 중입니다
        </p>
      </section>
    </article>
  );
}
