import type { ContractDoc, LinkTarget } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  contractKeys,
  contractSources,
  liveCount,
  sourceName,
} from '@/editors/links/dev/lib/contract-sources';

const FR: LinkTarget = {
  documentId: 'prd',
  itemKey: 'fr-12',
  documentKind: 'prd',
  kind: 'requirement',
  label: '공고 저장',
  code: 'FR-12',
  deleted: false,
};
const SCREEN: LinkTarget = {
  documentId: 'screens',
  itemKey: 's-04',
  documentKind: 'screens',
  kind: 'screen',
  label: '저장 목록',
  code: 'S-04',
  deleted: false,
};
const at = (itemKey: string) => ({ documentId: 'api', itemKey });

describe('엔드포인트 · 테이블을 이은 기획 항목 (D12 · D13)', () => {
  it('이 문서의 살아 있는 항목만 묻는다', () => {
    const item = (itemKey: string, deleted: boolean) => ({
      itemKey,
      kind: 'endpoint' as const,
      label: itemKey,
      contentHash: '',
      deleted,
    });
    const doc = (documentId: string, items: ContractDoc['items']) => ({
      documentId,
      devDocId: documentId,
      title: documentId,
      owners: [],
      items,
    });
    const docs = [
      doc('api', [item('get', false), item('gone', true)]),
      doc('erd', [item('table', false)]),
    ];
    expect(contractKeys(docs, 'api')).toEqual(['get']);
    expect(contractKeys(docs, 'none')).toEqual([]);
  });

  it('항목별로 묶고, 두 사람이 겹쳐 이은 것은 한 번만 둔다', () => {
    const sources = contractSources([
      { target: at('get'), source: FR },
      { target: at('get'), source: FR },
      { target: at('get'), source: SCREEN },
      { target: at('post'), source: FR },
    ]);
    expect([...sources]).toEqual([
      ['get', [FR, SCREEN]],
      ['post', [FR]],
    ]);
  });

  it('개수는 같은 항목을 한 번만, 지운 항목은 빼고 센다', () => {
    expect(liveCount([FR, FR, SCREEN])).toBe(2);
    expect(liveCount([FR, { ...SCREEN, deleted: true }])).toBe(1);
  });

  it('칩 글은 `PRD FR-12 · 공고 저장` · `화면 S-04 · 저장 목록`', () => {
    expect(sourceName(FR)).toBe('PRD FR-12 · 공고 저장');
    expect(sourceName(SCREEN)).toBe('화면 S-04 · 저장 목록');
  });
});
