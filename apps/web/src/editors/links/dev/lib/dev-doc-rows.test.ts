import type { LinkView } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import {
  devDocRows,
  DevDocRowState,
  isDevDocLink,
} from '@/editors/links/dev/lib/dev-doc-rows';
import { statusChips } from '@/editors/links/dev/lib/status-chips';

const DEV_DOC = 'dev-doc';
const LINK: LinkView = {
  id: 'link',
  source: 'fr',
  kind: 'trace',
  targetDocument: DEV_DOC,
  targetItem: DEV_DOC,
};
const PROJECTED = {
  devDocId: DEV_DOC,
  title: '투영 제목',
  fileName: 'file',
  status: 'todo',
  deleted: false,
} as const;
const LIVE = new Map([
  [DEV_DOC, { id: DEV_DOC, title: '트리 제목', path: 'a/b', status: 'done' }],
] as const);

const only = (known: Parameters<typeof devDocRows>[1]) =>
  devDocRows([LINK], known)[0];

describe('devDocRows', () => {
  it('대상 문서와 항목이 같은 연결만 개발 문서 연결이다', () => {
    expect(isDevDocLink(LINK)).toBe(true);
    expect(isDevDocLink({ ...LINK, targetItem: 'row' })).toBe(false);
  });

  it('살아 있는 문서는 트리가 투영본보다 앞선다', () => {
    expect(only({ live: LIVE, projected: [PROJECTED] })).toMatchObject({
      state: DevDocRowState.Live,
      title: '트리 제목',
      status: 'done',
    });
  });

  it('트리를 받지 못했으면 투영본으로 보인다', () => {
    expect(only({ live: undefined, projected: [PROJECTED] })).toMatchObject({
      state: DevDocRowState.Live,
      title: '투영 제목',
    });
  });

  it('투영본이 지운 문서라고 하면 마지막 제목으로 삭제됨이다', () => {
    const projected = [{ ...PROJECTED, deleted: true }];
    expect(only({ live: new Map(), projected })).toMatchObject({
      state: DevDocRowState.Deleted,
      title: '투영 제목',
    });
  });

  it('둘 다 받았는데 없으면 삭제됨, 하나라도 받기 전이면 불러오는 중이다', () => {
    expect(only({ live: new Map(), projected: [] })?.state).toBe(
      DevDocRowState.Deleted,
    );
    expect(only({ live: undefined, projected: [] })?.state).toBe(
      DevDocRowState.Loading,
    );
  });
});

describe('statusChips', () => {
  it('상태 순서로 세고 0개는 뺀다. 불러오는 중은 세지 않는다', () => {
    const live = DevDocRowState.Live;
    expect(
      statusChips([
        { state: live, status: null },
        { state: live, status: 'done' },
        { state: live, status: 'todo' },
        { state: live, status: 'done' },
        { state: DevDocRowState.Deleted, status: null },
        { state: DevDocRowState.Loading, status: null },
      ]).map(({ label, count }) => `${label} ${count}`),
    ).toEqual(['할 일 1', '완료 2', '상태 없음 1', '대상 삭제됨 1']);
  });
});
