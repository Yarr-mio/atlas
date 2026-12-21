import type { DevDocHead } from '@polaris/schema';

export interface DevDocBodyProps {
  /** 본문 편집기는 head.documents.human · agent(document id)로 연다 */
  head: DevDocHead;
}

/** 문서 본문 자리. W11-02가 Markdown 편집기로 채운다(이 파일은 지연 로딩 묶음에만 들어간다) */
export function DevDocBody({ head }: DevDocBodyProps) {
  return (
    <section
      aria-label="본문"
      data-document-id={head.documents.human ?? undefined}
      className="min-h-0 flex-1 px-8 py-6"
    />
  );
}
