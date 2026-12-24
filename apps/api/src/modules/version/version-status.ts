import { maxVersionLabel, type VersionStatus } from '@polaris/schema';

export interface VersionStatusInput {
  labels: readonly string[];
  /** 현재 버전. approved는 취소되지 않은 승인이 있는지(CD-30) */
  current: { label: string; contentHash: string; approved: boolean } | null;
  /** 지금 저장된 문서 내용의 해시. 해시 칸이 생기기 전 저장돼 아직 다시 저장되지 않았으면 null */
  contentHash: string | null;
  /** 문서 내용이 한 번이라도 저장됐는지 */
  saved: boolean;
  /** 에이전트가 채운 변경 노트 초안 */
  draftChangeSummary?: string | null;
  draftChangeReason?: string | null;
}

/** 변경 중 판정(CD-11): 현재 버전의 해시와 지금 문서의 해시가 다르면 변경 중. 태그가 없으면 변경 중이 아니다 */
export function versionStatus({
  labels,
  current,
  contentHash,
  saved,
  draftChangeSummary = null,
  draftChangeReason = null,
}: VersionStatusInput): VersionStatus {
  return {
    currentLabel: current?.label ?? null,
    changing: current !== null && current.contentHash !== contentHash,
    tagged: labels.length > 0,
    maxLabel: maxVersionLabel(labels),
    saved,
    currentApproved: current?.approved ?? false,
    draftChangeSummary,
    draftChangeReason,
  };
}

/** VersionScope가 고른 문서 칸: 태그 번호 · 현재 버전(취소되지 않은 승인 행) · 저장된 내용 해시 */
export interface StatusDocument {
  versions: readonly { label: string }[];
  currentVersion: {
    label: string;
    contentHash: string;
    approvals: readonly unknown[];
  } | null;
  content: { contentHash: string | null } | null;
  draftChangeSummary?: string | null;
  draftChangeReason?: string | null;
}

/** 문서 선택 결과 → 버전 상태. 현재 버전에 취소되지 않은 승인이 있으면 승인됨(CD-30) */
export function documentVersionStatus(document: StatusDocument): VersionStatus {
  const current = document.currentVersion;
  return versionStatus({
    labels: document.versions.map((version) => version.label),
    current: current && {
      label: current.label,
      contentHash: current.contentHash,
      approved: current.approvals.length > 0,
    },
    contentHash: document.content?.contentHash ?? null,
    saved: document.content !== null,
    draftChangeSummary: document.draftChangeSummary ?? null,
    draftChangeReason: document.draftChangeReason ?? null,
  });
}
