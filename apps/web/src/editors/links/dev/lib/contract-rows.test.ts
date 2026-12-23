import type { LinkView } from '@polaris/doc-model';
import type { ContractDoc, LinkReview } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  contractRows,
  isContractLink,
} from '@/editors/links/dev/lib/contract-rows';

const DOC: ContractDoc = {
  documentId: 'api',
  devDocId: 'dev-doc',
  title: 'API 명세',
  owners: [{ userId: 'user', name: '민석' }],
  items: [
    {
      itemKey: 'saves',
      kind: 'endpoint',
      label: 'POST /saves',
      contentHash: 'hash',
      deleted: false,
    },
  ],
};
const link = (id: string, targetItem = 'saves'): LinkView => ({
  id,
  source: 'fr',
  kind: 'trace',
  targetDocument: DOC.documentId,
  targetItem,
});
const review = (itemKey: string): LinkReview => ({
  linkIds: ['projected'],
  itemKey,
  reason: 'contract_changed',
  changed: {
    documentId: DOC.documentId,
    itemKey: 'saves',
    kind: 'endpoint',
    label: 'POST /saves',
    devDocId: DOC.devDocId,
  },
  contentHash: 'new-hash',
});

describe('이은 엔드포인트 · 테이블 줄', () => {
  it('동시에 달아 겹친 연결은 한 줄로, 이름 · 문서 · 담당을 담는다', () => {
    expect(contractRows([link('a'), link('b')], [DOC], [])).toEqual([
      {
        link: link('a'),
        kind: 'endpoint',
        name: 'POST /saves',
        deleted: false,
        devDocId: 'dev-doc',
        docTitle: 'API 명세',
        owners: ['민석'],
        review: null,
      },
    ]);
  });

  it('배지는 그 항목의 그 대상에만 붙는다', () => {
    const reviewOf = (itemKey: string) =>
      contractRows([link('a')], [DOC], [review(itemKey)])[0]?.review;
    expect(reviewOf('fr')).toEqual(review('fr'));
    expect(reviewOf('other')).toBeNull();
  });

  it('투영에 없는 항목은 삭제된 것으로, 다른 문서로 단 연결은 뺀다', () => {
    const other = { ...link('c'), targetDocument: 'policy' };
    const rows = contractRows([link('a', 'gone'), other], [DOC], []);
    expect(rows).toMatchObject([{ kind: null, name: '', deleted: true }]);
    expect(isContractLink(other, [DOC])).toBe(false);
  });
});
