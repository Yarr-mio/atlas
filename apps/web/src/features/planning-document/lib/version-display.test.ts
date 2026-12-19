import type { VersionStatus } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  canTagNewVersion,
  versionLabelText,
} from '@/features/planning-document/lib/version-display';

const UNTAGGED: VersionStatus = {
  currentLabel: null,
  changing: false,
  tagged: false,
  maxLabel: null,
};
const TAGGED: VersionStatus = {
  currentLabel: '1.0.0',
  changing: false,
  tagged: true,
  maxLabel: '1.0.0',
};
const CHANGING: VersionStatus = { ...TAGGED, changing: true };

describe('문서 머리 버전 표시 (CD-11 · CD-12)', () => {
  it('태그가 없으면 표시가 없고 `새 버전`은 켜진다', () => {
    expect(versionLabelText(UNTAGGED)).toBeNull();
    expect(canTagNewVersion(UNTAGGED)).toBe(true);
  });

  it('변경이 없으면 번호만, `새 버전`은 꺼진다', () => {
    expect(versionLabelText(TAGGED)).toBe('v1.0.0');
    expect(canTagNewVersion(TAGGED)).toBe(false);
  });

  it('변경 중이면 그 번호에서 변경 중, `새 버전`은 켜진다', () => {
    expect(versionLabelText(CHANGING)).toBe('v1.0.0에서 변경 중');
    expect(canTagNewVersion(CHANGING)).toBe(true);
  });
});
