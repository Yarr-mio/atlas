import { type VersionStatus, versionName } from '@polaris/schema';

const CHANGING_SUFFIX = '에서 변경 중';
const UNCHANGED_SUFFIX = ' · 변경 없음';
const UNTAGGED_SUMMARY = '아직 단 버전이 없습니다';

/** 문서 머리 2줄 버전 표시(CD-11): 태그가 없으면 null · `v1.0.0` · `v1.0.0에서 변경 중` */
export function versionLabelText(status: VersionStatus): string | null {
  if (status.currentLabel === null) {
    return null;
  }
  const name = versionName(status.currentLabel);
  return status.changing ? `${name}${CHANGING_SUFFIX}` : name;
}

/** `새 버전`(CD-12): 변경 중일 때만 켜진다. 태그가 하나도 없으면 언제나 켜진다 */
export function canTagNewVersion(status: VersionStatus): boolean {
  return !status.tagged || status.changing;
}

/** 버전 목록 맨 위 줄(C13): 태그 없음 · `v1.1.0 · 변경 없음` · `v1.1.0에서 변경 중` */
export function versionSummaryText(status: VersionStatus): string {
  const text = versionLabelText(status);
  if (text === null) {
    return UNTAGGED_SUMMARY;
  }
  return status.changing ? text : `${text}${UNCHANGED_SUFFIX}`;
}
