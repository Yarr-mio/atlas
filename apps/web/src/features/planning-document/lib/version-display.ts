import { type VersionStatus, versionName } from '@polaris/schema';

const CHANGING_SUFFIX = '에서 변경 중';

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
