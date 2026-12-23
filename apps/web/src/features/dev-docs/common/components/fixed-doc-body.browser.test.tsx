import {
  type DevDocHead,
  type FixedDevDocKind,
  FIXED_DEV_DOC_KINDS,
  FIXED_DEV_DOC_NAME,
} from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { FixedDocBody } from '@/features/dev-docs/common';

function head(kind: FixedDevDocKind, documentId: string): DevDocHead {
  const name = FIXED_DEV_DOC_NAME[kind];
  return {
    id: crypto.randomUUID(),
    kind,
    title: name,
    fileName: name,
    path: `공통/${name}`,
    category: null,
    date: null,
    branch: null,
    repository: null,
    documents: { human: null, agent: null, structured: documentId },
    createdAt: '2026-12-22T00:00:00.000Z',
    linksPending: false,
  };
}

describe('고정 문서 본문(W11-2)', () => {
  it.each(FIXED_DEV_DOC_KINDS)(
    '%s: 구조화 본문을 협업 연결로 열고 종류별 편집기 자리를 그린다',
    async (kind) => {
      const documentId = crypto.randomUUID();
      const screen = await render(
        <StrictMode>
          <FixedDocBody
            ws="polaris"
            projectKey="ATLAS"
            head={head(kind, documentId)}
            kind={kind}
            documentId={documentId}
            collabUrl={inject('collabUrl')}
          />
        </StrictMode>,
      );
      await expect
        .element(screen.getByText('이 편집기는 준비 중입니다'))
        .toBeVisible();
      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
    },
  );
});
