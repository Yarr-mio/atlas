import { PlanningKind, type PlanningOwner } from '@polaris/schema';
import { DOC } from '@/editors/links/testing/planning-hub';
import {
  type Hold,
  MEMBERS_FAKE,
  newHold,
} from '@/editors/links/testing/planning-hub-dev';
import { HttpStatus } from '@/shared/api-client';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';

const DOCUMENTS = /\/projects\/ATLAS\/planning-documents$/;
const OWNER = /\/planning-documents\/([^/]+)\/owner$/;

const [CREATOR] = MEMBERS_FAKE;

/** 기획 문서 종류 → 담당. 처음에는 모두 만든 사람(민석). null이면 팀에서 빠졌다 */
export const planningOwners = new Map<PlanningKind, PlanningOwner | null>();
let hold: Hold | null = null;

export function resetPlanningOwners(): void {
  hold = null;
  for (const kind of PlanningKind.options) {
    planningOwners.set(kind, { id: CREATOR.userId, name: CREATOR.name });
  }
}

/** 지금부터 담당 저장에 답하지 않는다. 돌려준 함수를 부르면 답하고, 온 순서대로 rejections로 거절한다 */
export function holdOwnerChanges(
  rejections: readonly ApiReply[] = [],
): () => void {
  const held = newHold(rejections);
  hold = held.hold;
  return held.release;
}

async function replyChange(
  documentId: string,
  body: unknown,
): Promise<ApiReply> {
  const rejection = hold?.rejections.shift();
  await hold?.released;
  if (rejection) {
    return rejection;
  }
  const { userId } = body as { userId: string };
  const kind = PlanningKind.options.find((item) => DOC[item] === documentId);
  const member = MEMBERS_FAKE.find((item) => item.userId === userId);
  if (!kind || !member) {
    return { status: HttpStatus.NotFound };
  }
  planningOwners.set(kind, { id: member.userId, name: member.name });
  return { status: HttpStatus.NoContent };
}

/** 기획 문서 목록(고정 id) · 담당 바꾸기에 답한다. 다른 호출은 undefined */
export function replyPlanningDocuments(
  call: ApiCall,
): ApiReply | Promise<ApiReply> | undefined {
  const documentId = OWNER.exec(call.path)?.[1];
  if (documentId !== undefined) {
    return replyChange(documentId, call.body);
  }
  return DOCUMENTS.test(call.path)
    ? {
        body: {
          items: PlanningKind.options.map((kind) => ({
            id: DOC[kind],
            kind,
            owner: planningOwners.get(kind) ?? null,
          })),
        },
      }
    : undefined;
}
