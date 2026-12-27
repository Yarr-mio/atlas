import { z } from 'zod';

/**
 * SSE 무효화 이벤트의 대상 (ST-11, 엔티티별 무효화 표).
 * 값을 더하면 웹 invalidation.ts의 Record에 행이 없어 타입 검사가 실패한다(ST-12)
 */
export const SseEntity = z.enum([
  'workspace',
  'workspace_agent_guide',
  'membership',
  'invite',
  'project',
  'audit_log',
  'user_preference',
  'projection',
  'trash',
  'document_version',
  'version_approval',
  'planning_approver',
  'qa_case',
  'qa_bug',
  'qa_incident',
  'inbox_item',
  'comment',
  'project_repository',
  'dev_doc',
  'dev_doc_history',
  'document_proposal',
  'issue',
]);
export type SseEntity = z.infer<typeof SseEntity>;

export const SseOp = z.enum(['created', 'updated', 'deleted']);
export type SseOp = z.infer<typeof SseOp>;

/** 바뀐 대상만 알린다. 내용은 보내지 않고 웹이 쿼리를 무효화한다(ST-5 · ST-11) */
export const SseEvent = z.object({
  entity: SseEntity,
  op: SseOp,
  id: z.string(),
  workspaceId: z.uuid(),
  projectId: z.uuid().optional(),
  docId: z.uuid().optional(),
  at: z.iso.datetime(),
});
export type SseEvent = z.infer<typeof SseEvent>;

/** SSE `event:` 이름. 웹은 이 이름 하나만 듣는다 */
export const SSE_EVENT_NAME = 'change';
