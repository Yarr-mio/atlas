import type { LinkView } from '@polaris/doc-model';
import type { LinkTarget } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { linkRows } from '@/editors/links/lib/link-rows';

const DOC = '00000000-0000-4000-8000-0000000000aa';
const LIVE = '00000000-0000-4000-8000-000000000001';
const GONE = '00000000-0000-4000-8000-000000000002';
const UNKNOWN = '00000000-0000-4000-8000-000000000003';

const link = (targetItem: string): LinkView => ({
  id: `link-${targetItem}`,
  source: '00000000-0000-4000-8000-0000000000ff',
  targetDocument: DOC,
  targetItem,
  kind: 'trace',
});

const target = (itemKey: string, deleted: boolean): LinkTarget => ({
  documentId: DOC,
  itemKey,
  documentKind: 'policy',
  kind: 'policy_row',
  label: '회원 보관',
  code: 'REQ-SV-011',
  deleted,
});

describe('연결 목록 줄 상태 (TR-1 · TR-5)', () => {
  it('대상을 받기 전에는 불러오는 중이다', () => {
    expect(linkRows([link(LIVE)], undefined).map((row) => row.state)).toEqual([
      'loading',
    ]);
  });

  it('살아 있는 대상은 live, 지운 대상 · 투영에 없는 대상은 deleted다', () => {
    const rows = linkRows(
      [link(LIVE), link(GONE), link(UNKNOWN)],
      [target(LIVE, false), target(GONE, true)],
    );
    expect(rows.map((row) => row.state)).toEqual([
      'live',
      'deleted',
      'deleted',
    ]);
    expect(rows[1]?.target?.code).toBe('REQ-SV-011');
    expect(rows[2]?.target).toBeNull();
  });
});
