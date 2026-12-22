import { z } from 'zod';
import { IssueParam, IssuePerson } from './issue.ts';
import { StatusUpdateItem } from './issue-progress.ts';

/**
 * 이슈 상세 타임라인(I-7 · F05 2번): 진행 기록과 댓글을 시간순으로 섞어 보여 준다. 저장은 따로다.
 * 항목 종류마다 `type`이 다르고, 모든 항목은 id · createdAt을 가진다. 종류를 더할 때(W13-03 진행 기록)
 * 여기 항목 스키마를 하나 만들어 IssueTimelineEntry에 넣고, 서버는 IssueTimelineSources에 원천을 등록한다
 */
export const IssueTimelineEntryType = {
  Comment: 'comment',
  StatusUpdate: 'status_update',
} as const;

/** 이슈 댓글 하나(저장 comment_thread.issue_id, 대화 하나에 댓글 하나). id는 대화 id */
export const IssueCommentEntry = z.object({
  type: z.literal(IssueTimelineEntryType.Comment),
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  author: IssuePerson,
  /** 멘션 표기 그대로(`@[이름](user id)`) */
  body: z.string(),
  editedAt: z.iso.datetime().nullable(),
});
export type IssueCommentEntry = z.infer<typeof IssueCommentEntry>;

/** 진행 기록 하나(W13-03, 저장 status_update). id는 기록 id(받은함 인계 항목의 entryId) */
export const IssueStatusUpdateEntry = StatusUpdateItem.extend({
  type: z.literal(IssueTimelineEntryType.StatusUpdate),
});
export type IssueStatusUpdateEntry = z.infer<typeof IssueStatusUpdateEntry>;

export const IssueTimelineEntry = z.discriminatedUnion('type', [
  IssueCommentEntry,
  IssueStatusUpdateEntry,
]);
export type IssueTimelineEntry = z.infer<typeof IssueTimelineEntry>;
export type IssueTimelineEntryKind = IssueTimelineEntry['type'];

/** `GET /issues/:number/timeline`: 오래된 것부터(같은 시각이면 id 순) */
export const IssueTimeline = z.object({ items: z.array(IssueTimelineEntry) });
export type IssueTimeline = z.infer<typeof IssueTimeline>;

/** 타임라인 항목 하나(`/issues/:number/comments/:entryId`) */
export const IssueEntryParam = IssueParam.extend({ entryId: z.uuid() });
export type IssueEntryParam = z.infer<typeof IssueEntryParam>;
