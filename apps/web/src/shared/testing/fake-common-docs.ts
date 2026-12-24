import {
  commonDevDocPath,
  type DevDocCommonDoc,
  devDocDate,
  type DevDocHead,
  type DevDocProperties,
  isFixedDevDocKind,
} from '@polaris/schema';

export const CREATED_AT = '2026-12-20T00:00:00.000Z';
export const NEW_HEAD = { createdAt: CREATED_AT, linksPending: false };
/** 앱이 새 문서에 붙이는 오늘 날짜와 같다 */
export const TODAY = devDocDate(new Date());

/** 공통 문서 머리 */
export function commonHead(
  doc: DevDocCommonDoc,
  body: string = crypto.randomUUID(),
): DevDocHead {
  const fixed = isFixedDevDocKind(doc.kind);
  return {
    id: doc.id,
    kind: doc.kind,
    title: doc.title,
    fileName: doc.fileName,
    path: commonDevDocPath(doc.fileName),
    category: null,
    date: fixed ? null : TODAY,
    branch: null,
    repository: null,
    documents: {
      human: fixed ? null : body,
      agent: null,
      structured: fixed ? body : null,
    },
    ...NEW_HEAD,
  };
}

/** 공통 문서 속성: 레포 · 폴더가 없고 담당은 문서에 바로 둔다 */
export function commonProperties(doc: DevDocCommonDoc): DevDocProperties {
  const fixed = isFixedDevDocKind(doc.kind);
  return {
    devDocId: doc.id,
    kind: doc.kind,
    repository: null,
    branch: null,
    category: null,
    date: fixed ? null : TODAY,
    statusApplies: !fixed,
    status: doc.status,
    tags: [],
    assignees: { scope: 'document', people: [] },
  };
}
