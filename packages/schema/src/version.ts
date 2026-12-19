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
});
export type VersionStatus = z.infer<typeof VersionStatus>;
