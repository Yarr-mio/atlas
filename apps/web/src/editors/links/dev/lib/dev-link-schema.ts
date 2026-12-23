import {
  DevDocTreeDoc,
  IssuePerson,
  LinkTarget,
  LinkTargetList,
  LinkTargetRef,
} from '@polaris/schema';

/**
 * W12-01(#337)이 packages/schema에 만들 `GET /dev-links` 계약의 임시 모양. 웹은 zod를 직접 쓰지 않아 있는
 * 스키마에서 조립한다. 01이 머지되면 그 타입으로 바꾼다
 */
const DevLinkAssignee = IssuePerson.pick({ name: true }).extend({
  id: IssuePerson.shape.userId,
});
export type DevLinkAssignee = ReturnType<typeof DevLinkAssignee.parse>;

const DevLinkDoc = DevDocTreeDoc.pick({
  title: true,
  fileName: true,
  status: true,
}).extend({
  devDocId: DevDocTreeDoc.shape.id,
  deleted: LinkTarget.shape.deleted,
});
export type DevLinkDoc = ReturnType<typeof DevLinkDoc.parse>;

/** FR · 화면(최상위 프레임) 하나의 개발 담당과 이은 개발 문서 */
const DevLinkItem = LinkTargetRef.pick({ itemKey: true }).extend({
  assignee: DevLinkAssignee.nullable(),
  devDocs: DevLinkDoc.array(),
});
export type DevLinkItem = ReturnType<typeof DevLinkItem.parse>;

export const DevLinkList = LinkTargetList.extend({
  items: DevLinkItem.array(),
});
export type DevLinkList = ReturnType<typeof DevLinkList.parse>;
