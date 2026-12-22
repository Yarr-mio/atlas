import { DEFAULT_DEV_DOC_FILTER, type DevDocCommonDoc } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { visibleCommonDocs } from '@/features/dev-docs/common/lib/visible';

const ME = crypto.randomUUID();

function doc(
  kind: DevDocCommonDoc['kind'],
  fileName: string,
  overrides: Partial<DevDocCommonDoc> = {},
): DevDocCommonDoc {
  return {
    id: crypto.randomUUID(),
    kind,
    title: fileName,
    fileName,
    assigneeIds: [],
    status: null,
    ...overrides,
  };
}

const DOCS = [
  doc('api_spec', 'API 명세', { assigneeIds: [ME] }),
  doc('erd', 'ERD'),
  doc('markdown', '내 메모', { assigneeIds: [ME], status: 'todo' }),
  doc('markdown', '남 메모', { status: 'done' }),
];

function names(docs: readonly DevDocCommonDoc[]): string[] {
  return docs.map(({ fileName }) => fileName);
}

describe('visibleCommonDocs', () => {
  it('필터가 없으면 모두', () => {
    expect(
      names(
        visibleCommonDocs(DOCS, { filter: DEFAULT_DEV_DOC_FILTER, meId: ME }),
      ),
    ).toEqual(['API 명세', 'ERD', '내 메모', '남 메모']);
  });

  it('내 담당이면 내가 담당인 고정 · 자유 문서만', () => {
    const filter = { ...DEFAULT_DEV_DOC_FILTER, mine: true };
    expect(names(visibleCommonDocs(DOCS, { filter, meId: ME }))).toEqual([
      'API 명세',
      '내 메모',
    ]);
  });

  it('상태 필터는 자유 문서에만 걸리고 고정 문서는 남는다', () => {
    const filter = { ...DEFAULT_DEV_DOC_FILTER, statuses: ['done' as const] };
    expect(names(visibleCommonDocs(DOCS, { filter, meId: ME }))).toEqual([
      'API 명세',
      'ERD',
      '남 메모',
    ]);
  });
});
