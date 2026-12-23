import type { LinkView } from '@polaris/doc-model';
import type { DevDocStatus } from '@polaris/schema';
import type { DevDocOption } from '@/editors/links/dev/lib/dev-doc-options';
import type { DevLinkDoc } from '@/editors/links/dev/lib/dev-link-schema';
import { targetKey } from '@/editors/links/lib/link-rows';

export const DevDocRowState = {
  Loading: 'loading',
  Live: 'live',
  Deleted: 'deleted',
} as const;
export type DevDocRowState =
  (typeof DevDocRowState)[keyof typeof DevDocRowState];

/** 이은 개발 문서 한 줄: Y.Doc 연결 + 서버가 아는 문서 */
export interface DevDocRowView {
  readonly link: LinkView;
  readonly devDocId: string;
  readonly state: DevDocRowState;
  readonly title: string;
  /** 트리에 없으면 '' */
  readonly path: string;
  readonly status: DevDocStatus | null;
}

/** 개발 문서로 단 연결: 대상 문서 · 항목이 모두 그 개발 문서 id다(CD-3) */
export function isDevDocLink(
  link: Pick<LinkView, 'targetDocument' | 'targetItem'>,
): boolean {
  return link.targetDocument === link.targetItem;
}

/** 후보에서 뺄 때 쓰는 그 문서의 targetKey */
export function devDocKey({ devDocId }: Pick<DevDocRowView, 'devDocId'>) {
  return targetKey(devDocId, devDocId);
}

export interface KnownDevDocs {
  /** 개발 문서 트리(살아 있는 문서). 받기 전이면 undefined */
  live: ReadonlyMap<string, DevDocOption> | undefined;
  /** 그 항목의 투영된 연결(지운 문서의 마지막 제목). 받기 전이면 undefined */
  projected: readonly DevLinkDoc[] | undefined;
}

type KnownDoc = Pick<DevDocRowView, 'state' | 'title' | 'path' | 'status'>;

const LOADING_DOC: KnownDoc = {
  state: DevDocRowState.Loading,
  title: '',
  path: '',
  status: null,
};
const MISSING_DOC: KnownDoc = {
  ...LOADING_DOC,
  state: DevDocRowState.Deleted,
};

/** 투영본이 아는 문서: 지운 문서도 마지막 제목이 있다 */
function projectedDoc({ title, status, deleted }: DevLinkDoc): KnownDoc {
  return {
    state: deleted ? DevDocRowState.Deleted : DevDocRowState.Live,
    title,
    path: '',
    status,
  };
}

/**
 * 살아 있는 문서는 트리가 가장 새것이고(상태를 바꾸면 바로 온다), 트리에 없으면 투영본을 본다.
 * 둘 다 받았는데 없으면 지운 문서로 본다
 */
function knownDoc(devDocId: string, { live, projected }: KnownDevDocs) {
  const option = live?.get(devDocId);
  if (option) {
    const { title, path, status } = option;
    return { state: DevDocRowState.Live, title, path, status };
  }
  const doc = projected?.find((item) => item.devDocId === devDocId);
  if (doc) {
    return projectedDoc(doc);
  }
  return live && projected ? MISSING_DOC : LOADING_DOC;
}

/** 연결마다 문서의 제목 · 경로 · 상태를 붙인다 */
export function devDocRows(
  links: readonly LinkView[],
  known: KnownDevDocs,
): DevDocRowView[] {
  return links.map((link) => ({
    link,
    devDocId: link.targetDocument,
    ...knownDoc(link.targetDocument, known),
  }));
}
