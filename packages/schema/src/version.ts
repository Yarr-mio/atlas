import { z } from 'zod';
import { ProjectParam } from './project.ts';
import { VersionLabel } from './version-label.ts';

export const VERSION_NOTE_MAX_LENGTH = 2000;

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
});
export type VersionStatus = z.infer<typeof VersionStatus>;

const VersionPerson = z.object({
  id: z.uuid(),
  name: z.string(),
});

/** 버전 목록 한 행(CD-28). 승인 배지(W09-05) · 확인 n/m(W12)은 아직 없다 */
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
});
export type VersionItem = z.infer<typeof VersionItem>;

/** 버전 목록: 번호 내림차순(최신 번호가 위, CD-28) */
export const VersionList = z.object({
  items: z.array(VersionItem),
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

export const RESTORE_REASON_MAX_LENGTH = 200;

/** 버전 복원(CD-16 · CD-18): 복원 사유 한 줄은 선택이다 */
export const RestoreVersionInput = z.strictObject({
  reason: z.string().trim().max(RESTORE_REASON_MAX_LENGTH).optional(),
});
export type RestoreVersionInput = z.infer<typeof RestoreVersionInput>;
