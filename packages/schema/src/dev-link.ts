import { z } from 'zod';
import { DevDocStatus } from './dev-doc.ts';
import { AnchorKind } from './link.ts';
import { LinkTarget, LinkTargetRef } from './link-target.ts';
import { ProjectParam } from './project.ts';

/** 개발 담당 · 개발 문서 연결이 있는 기획 항목(CD-3 · CD-4 · CD-5): FR과 화면(최상위 프레임)만 */
export const DevLinkItemKind = AnchorKind.extract(['requirement', 'screen']);
export type DevLinkItemKind = z.infer<typeof DevLinkItemKind>;

/** 그 기획 문서 항목들의 개발 담당 · 연결된 개발 문서를 묻는다 */
export const DevLinkQuery = z.object({ documentId: z.uuid() });
export type DevLinkQuery = z.infer<typeof DevLinkQuery>;

const DevLinkPerson = z.object({ id: z.uuid(), name: z.string() });

/** 연결된 개발 문서 하나(CD-6 상태 칩). 영구 삭제된 문서는 이름 사본만 남는다 */
export const DevLinkDoc = z.object({
  devDocId: z.uuid(),
  title: z.string(),
  /** 영구 삭제된 문서는 title과 같은 이름 사본 */
  fileName: z.string(),
  /** 상태가 비었거나 고정 문서면 null("상태 없음") */
  status: DevDocStatus.nullable(),
  /** 휴지통에 있거나 영구 삭제됨("대상 삭제됨") */
  deleted: z.boolean(),
});
export type DevLinkDoc = z.infer<typeof DevLinkDoc>;

/** 기획 항목 하나의 개발 쪽: 개발 담당 1명(CD-3)과 연결된 개발 문서 */
export const DevLinkItem = z.object({
  itemKey: z.uuid(),
  assignee: DevLinkPerson.nullable(),
  devDocs: z.array(DevLinkDoc),
});
export type DevLinkItem = z.infer<typeof DevLinkItem>;

/** 살아 있는 FR · 화면마다 한 줄. 담당 · 연결이 없어도 들어 있다 */
export const DevLinkList = z.object({ items: z.array(DevLinkItem) });
export type DevLinkList = z.infer<typeof DevLinkList>;

export const DevAssigneeParam = ProjectParam.extend({
  documentId: z.uuid(),
  itemKey: z.uuid(),
});
export type DevAssigneeParam = z.infer<typeof DevAssigneeParam>;

/** 개발 담당 지정(CD-3). null이면 해제 */
export const SetDevAssigneeInput = z.object({ userId: z.uuid().nullable() });
export type SetDevAssigneeInput = z.infer<typeof SetDevAssigneeInput>;

/** 이 개발 문서로 이어진 기획 항목(D01 속성 패널). 연결은 기획 문서 Y.Doc에 있다 */
export const PlanningLinkList = z.object({ items: z.array(LinkTarget) });
export type PlanningLinkList = z.infer<typeof PlanningLinkList>;

/** 개발 쪽에서 연결 · 해제할 기획 항목. 서버가 그 기획 문서 Y.Doc에 넣고 뺀다 */
export const PlanningLinkInput = LinkTargetRef;
export type PlanningLinkInput = z.infer<typeof PlanningLinkInput>;
