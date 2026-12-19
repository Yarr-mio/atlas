import { maxVersionLabel, type VersionStatus } from '@polaris/schema';

export interface VersionStatusInput {
  labels: readonly string[];
  /** 현재 버전. approved는 취소되지 않은 승인이 있는지(CD-30) */
  current: { label: string; contentHash: string; approved: boolean } | null;
  /** 지금 저장된 문서 내용의 해시. 해시 칸이 생기기 전 저장돼 아직 다시 저장되지 않았으면 null */
  contentHash: string | null;
  /** 문서 내용이 한 번이라도 저장됐는지 */
  saved: boolean;
}

/** 변경 중 판정(CD-11): 현재 버전의 해시와 지금 문서의 해시가 다르면 변경 중. 태그가 없으면 변경 중이 아니다 */
export function versionStatus({
  labels,
  current,
  contentHash,
  saved,
}: VersionStatusInput): VersionStatus {
  return {
    currentLabel: current?.label ?? null,
    changing: current !== null && current.contentHash !== contentHash,
    tagged: labels.length > 0,
    maxLabel: maxVersionLabel(labels),
    saved,
    currentApproved: current?.approved ?? false,
  };
}
