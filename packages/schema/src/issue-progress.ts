import { z } from 'zod';
import {
  IssueDetail,
  IssuePerson,
  IssueStatus,
  StatusUpdateKind,
} from './issue.ts';

export const STATUS_UPDATE_TEXT_MAX = 2_000;
export const STATUS_UPDATE_REF_MAX = 500;
export const STATUS_UPDATE_LINKS_MAX = 20;
export const COMMIT_SHA_MAX = 64;

/** 사람 · 에이전트가 남길 수 있는 기록 종류. system은 GitHub 이벤트(W15) */
export const PostableStatusKind = StatusUpdateKind.exclude(['system']);
export type PostableStatusKind = z.infer<typeof PostableStatusKind>;

/** 화면 칩 문구(E04) */
export const STATUS_UPDATE_KIND_LABEL: Readonly<
  Record<StatusUpdateKind, string>
> = {
  start: '시작',
  progress: '진척',
  blocked: '막힘',
  handoff: '인계',
  done: '종료',
  system: '시스템',
};

/**
 * 진행 기록 `links` 입력: 이 프로젝트 개발 문서의 id 목록(웹 인계 창 · MCP post_status_update 공통).
 * 없는 문서 · 휴지통 · 다른 프로젝트 문서가 하나라도 있으면 400 issue.link_doc_invalid
 */
export const StatusUpdateLinksInput = z
  .array(z.uuid().toLowerCase())
  .max(STATUS_UPDATE_LINKS_MAX);
export type StatusUpdateLinksInput = z.infer<typeof StatusUpdateLinksInput>;

export const StatusUpdateLinkKind = {
  DevDoc: 'dev_doc',
  Text: 'text',
} as const;

/** 읽을 때의 관련 문서 하나. 문서 이름은 저장하지 않고 읽을 때의 이름을 준다 */
export const StatusUpdateLink = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(StatusUpdateLinkKind.DevDoc),
    devDocId: z.uuid(),
    /** 지금 이름. 휴지통에 있거나 완전히 지운 문서는 null(화면은 "삭제된 문서") */
    title: z.string().nullable(),
  }),
  /** 문서 id로 바꾸기 전(2026-12-23)에 글로 남긴 것 */
  z.object({ kind: z.literal(StatusUpdateLinkKind.Text), text: z.string() }),
]);
export type StatusUpdateLink = z.infer<typeof StatusUpdateLink>;

const Text = z.string().trim().max(STATUS_UPDATE_TEXT_MAX);
const Ref = z.string().trim().min(1).max(STATUS_UPDATE_REF_MAX);

/**
 * 진행 기록 남기기(I-2 · I-4, MCP post_status_update와 같은 입력).
 * start → 점유 + in_progress, blocked → 막힘 + 사유(summary), handoff · done → 점유 해제, done → 완료.
 * handoff는 다음 할 일(next)이 필수이고 summary가 비면 next를 쓴다. 주의점은 blockers, 관련 문서는 links(개발 문서 id).
 * assigneeIds는 handoff에서만: 담당을 그 목록으로 바꾸고 받은 사람에게 issue_handoff를 보낸다
 */
export const PostStatusUpdateInput = z
  .object({
    kind: PostableStatusKind,
    summary: Text.default(''),
    next: Text.nullable().optional(),
    blockers: Text.nullable().optional(),
    branch: Ref.nullable().optional(),
    commitSha: z
      .string()
      .trim()
      .min(1)
      .max(COMMIT_SHA_MAX)
      .nullable()
      .optional(),
    links: StatusUpdateLinksInput.default([]),
    assigneeIds: z.array(z.uuid()).optional(),
  })
  .superRefine((value, ctx) => {
    const handoff = value.kind === PostableStatusKind.enum.handoff;
    if (handoff && !value.next) {
      ctx.addIssue({
        code: 'custom',
        path: ['next'],
        message: '다음 할 일이 필요하다',
      });
    }
    if (!handoff && value.summary === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['summary'],
        message: '요약이 필요하다',
      });
    }
    if (!handoff && value.assigneeIds !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['assigneeIds'],
        message: '담당 바꾸기는 인계에서만',
      });
    }
  });
export type PostStatusUpdateInput = z.input<typeof PostStatusUpdateInput>;

/** 타임라인 항목 하나(추가 전용) */
export const StatusUpdateItem = z.object({
  id: z.uuid(),
  kind: StatusUpdateKind,
  summary: z.string(),
  next: z.string().nullable(),
  blockers: z.string().nullable(),
  branch: z.string().nullable(),
  commitSha: z.string().nullable(),
  links: z.array(StatusUpdateLink),
  statusFrom: IssueStatus.nullable(),
  statusTo: IssueStatus.nullable(),
  actor: IssuePerson.nullable(),
  /** 에이전트가 남겼으면 그 토큰(화면은 "via 에이전트") */
  viaGrantId: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
});
export type StatusUpdateItem = z.infer<typeof StatusUpdateItem>;

/** 기록 결과. otherClaim은 다른 사람이 점유 중이었으면 그 사람(막지 않고 알린다) */
export const PostStatusUpdateResult = z.object({
  update: StatusUpdateItem,
  issue: IssueDetail,
  otherClaim: IssuePerson.nullable(),
});
export type PostStatusUpdateResult = z.infer<typeof PostStatusUpdateResult>;
