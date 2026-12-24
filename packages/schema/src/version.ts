import { z } from 'zod';
import { VersionNoticeSummary } from './change-notice.ts';
import { ProjectParam } from './project.ts';
import { VersionLabel } from './version-label.ts';

export const VERSION_NOTE_MAX_LENGTH = 2000;
export const REVOKE_REASON_MAX_LENGTH = 1000;

const VersionNote = z.string().trim().max(VERSION_NOTE_MAX_LENGTH);

/** 기획 문서 하나의 버전 경로 */
export const DocumentVersionParam = ProjectParam.extend({
  documentId: z.uuid(),
});
export type DocumentVersionParam = z.infer<typeof DocumentVersionParam>;

/** 버전 하나의 경로 */
export const VersionParam = DocumentVersionParam.extend({
  versionId: z.uuid(),
});
export type VersionParam = z.infer<typeof VersionParam>;

/**
 * 태그 달기(CD-14 · CD-15): 번호 + 변경 노트 두 칸(무엇 · 왜).
 * 첫 태그는 노트 선택, 두 번째부터 둘 다 필수다. 이 규칙은 문서의 태그 수에 달려 있어 서버가 판정한다
 */
export const CreateVersionTagInput = z.object({
  label: VersionLabel,
  changeSummary: VersionNote.optional(),
  changeReason: VersionNote.optional(),
});
export type CreateVersionTagInput = z.infer<typeof CreateVersionTagInput>;

/** 문서 머리 버전 표시(CD-11 · CD-12)와 태그 달기 창이 읽는 상태 */
export const VersionStatus = z.object({
  /** 현재 버전(CD-16). 태그가 없으면 null */
  currentLabel: VersionLabel.nullable(),
  /** 현재 버전 이후 내용이 바뀌었는지. 태그가 없으면 false */
  changing: z.boolean(),
  tagged: z.boolean(),
  /** 모든 태그 중 가장 큰 번호. 다음 태그는 이보다 커야 한다(CD-13) */
  maxLabel: VersionLabel.nullable(),
  /** 문서 내용이 한 번이라도 저장됐는지. 아니면 태그를 달 수 없다 */
  saved: z.boolean(),
  /** 현재 버전이 승인됐는지(CD-30 머리 배지). 태그가 없으면 false */
  currentApproved: z.boolean(),
  /** 에이전트가 채운 다음 버전 변경 노트 초안(W14-05) */
  draftChangeSummary: z.string().nullable().default(null),
  draftChangeReason: z.string().nullable().default(null),
});
export type VersionStatus = z.infer<typeof VersionStatus>;

const VersionPerson = z.object({
  id: z.uuid(),
  name: z.string(),
});

/** 버전의 가장 최근 승인 기록(CD-32 · CD-33). 취소됐으면 revoked*가 채워져 있다 */
export const VersionApproval = z.object({
  approvedBy: VersionPerson,
  approvedAt: z.iso.datetime(),
  revokedBy: VersionPerson.nullable(),
  revokedAt: z.iso.datetime().nullable(),
  revokeReason: z.string().nullable(),
});
export type VersionApproval = z.infer<typeof VersionApproval>;

/** 취소되지 않은 승인이 있으면 `승인됨`(CD-30) */
export function isApproved(approval: VersionApproval | null): boolean {
  return approval !== null && approval.revokedAt === null;
}

/** 버전 목록 한 행(CD-28) */
export const VersionItem = z.object({
  id: z.uuid(),
  label: VersionLabel,
  /** 지금 문서의 기준 버전(CD-16) */
  current: z.boolean(),
  createdAt: z.iso.datetime(),
  createdBy: VersionPerson,
  changeSummary: z.string().nullable(),
  changeReason: z.string().nullable(),
  /** 변경 노트를 고친 사람 · 시각(CD-26). 고친 적 없으면 null */
  noteEditedBy: VersionPerson.nullable(),
  noteEditedAt: z.iso.datetime().nullable(),
  /** 가장 최근 승인 기록. 승인된 적 없으면 null */
  approval: VersionApproval.nullable(),
  /** 기획 변경 알림의 확인 n/m. 보낸 적 없으면 빈 배열 */
  notices: z.array(VersionNoticeSummary),
});
export type VersionItem = z.infer<typeof VersionItem>;

/** 버전 목록: 번호 내림차순(최신 번호가 위, CD-28) */
export const VersionList = z.object({
  items: z.array(VersionItem),
  /** 보는 사람이 이 프로젝트의 기획 문서 승인자인지(AC-CD-16 `승인` 버튼) */
  canApprove: z.boolean(),
});
export type VersionList = z.infer<typeof VersionList>;

/**
 * 변경 노트 수정(CD-26): 태그 뒤에는 노트 두 칸만 고친다. 번호 · 내용 칸은 받지 않는다(AC-CD-17).
 * 첫 태그만 노트가 선택이다(CD-14). 이 규칙은 그 버전이 첫 태그인지에 달려 있어 서버가 판정한다
 */
export const UpdateVersionNoteInput = z.strictObject({
  changeSummary: VersionNote,
  changeReason: VersionNote,
});
export type UpdateVersionNoteInput = z.infer<typeof UpdateVersionNoteInput>;

/** 에이전트 변경 노트 초안 저장(W14-05). 버전 태그 생성/승인은 불가 */
export const WriteChangeNoteDraftInput = z.strictObject({
  changeSummary: VersionNote,
  changeReason: VersionNote,
});
export type WriteChangeNoteDraftInput = z.infer<
  typeof WriteChangeNoteDraftInput
>;

export const RESTORE_REASON_MAX_LENGTH = 200;

/** 버전 복원(CD-16 · CD-18): 복원 사유 한 줄은 선택이다 */
export const RestoreVersionInput = z.strictObject({
  reason: z.string().trim().max(RESTORE_REASON_MAX_LENGTH).optional(),
});
export type RestoreVersionInput = z.infer<typeof RestoreVersionInput>;

/** 승인 취소(CD-33): 이유 필수 */
export const RevokeVersionApprovalInput = z.object({
  reason: z.string().trim().min(1).max(REVOKE_REASON_MAX_LENGTH),
});
export type RevokeVersionApprovalInput = z.infer<
  typeof RevokeVersionApprovalInput
>;
