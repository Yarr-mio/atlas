import { describe, expect, it } from 'vitest';
import {
  compareVersionLabels,
  labelNotGreaterMessage,
  maxVersionLabel,
  nextVersionLabels,
  VersionLabel,
  versionName,
} from './version-label.ts';

describe('버전 번호 검증 (CD-13)', () => {
  it.each(['1.0.0', '0.0.1', '10.20.30', '1.0.0-beta.1', '2.1.0-rc.0'])(
    '%s는 받는다',
    (label) => {
      expect(VersionLabel.safeParse(label).success).toBe(true);
    },
  );

  it.each([
    'v1.0.0',
    '1.0',
    '1.0.0.0',
    '01.0.0',
    '1.0.0-beta',
    '1.0.0-Beta.1',
    '1.0.0+build.1',
    '',
  ])('%s는 거부한다', (label) => {
    expect(VersionLabel.safeParse(label).success).toBe(false);
  });
});

describe('버전 번호 비교', () => {
  it('숫자 부분을 앞에서부터 숫자로 비교한다', () => {
    expect(compareVersionLabels('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersionLabels('1.0.5', '1.1.0')).toBeLessThan(0);
    expect(compareVersionLabels('2.0.0', '1.99.99')).toBeGreaterThan(0);
    expect(compareVersionLabels('1.1.0', '1.1.0')).toBe(0);
  });

  it('같은 번호의 사전 버전은 정식 버전보다 작고, 사전 버전끼리는 이름 · 숫자 순이다', () => {
    expect(compareVersionLabels('1.0.0-beta.1', '1.0.0')).toBeLessThan(0);
    expect(compareVersionLabels('1.0.0-beta.2', '1.0.0-beta.10')).toBeLessThan(
      0,
    );
    expect(compareVersionLabels('1.0.0-alpha.9', '1.0.0-beta.1')).toBeLessThan(
      0,
    );
    expect(compareVersionLabels('1.0.1-beta.1', '1.0.0')).toBeGreaterThan(0);
  });

  it('가장 큰 번호는 입력 순서와 상관없다', () => {
    expect(maxVersionLabel(['1.0.2', '1.0.10', '1.0.3'])).toBe('1.0.10');
    expect(maxVersionLabel(['1.1.0', '1.1.0-beta.1'])).toBe('1.1.0');
    expect(maxVersionLabel([])).toBeNull();
  });
});

describe('다음 번호 제안', () => {
  it('가장 큰 번호에서 patch · minor · major를 올린다', () => {
    expect(nextVersionLabels('1.0.3')).toEqual({
      release: null,
      patch: '1.0.4',
      minor: '1.1.0',
      major: '2.0.0',
    });
  });

  it('사전 버전은 같은 core의 정식 번호와, 숫자 부분에서 올린 번호를 제안한다', () => {
    expect(nextVersionLabels('1.2.0-beta.1')).toEqual({
      release: '1.2.0',
      patch: '1.2.1',
      minor: '1.3.0',
      major: '2.0.0',
    });
  });

  it('태그가 없으면 0.0.0에서 올린다', () => {
    expect(nextVersionLabels(null)).toEqual({
      release: null,
      patch: '0.0.1',
      minor: '0.1.0',
      major: '1.0.0',
    });
  });

  it('제안 번호는 언제나 가장 큰 번호보다 크다', () => {
    for (const max of ['1.0.3', '1.2.0-beta.1', '0.0.0']) {
      const { release, patch, minor, major } = nextVersionLabels(max);
      for (const next of [release ?? patch, patch, minor, major]) {
        expect(compareVersionLabels(next, max)).toBeGreaterThan(0);
      }
    }
  });

  it('표기는 v를 붙이고, 작은 번호 문구는 가장 큰 번호를 든다', () => {
    expect(versionName('1.1.0')).toBe('v1.1.0');
    expect(labelNotGreaterMessage('1.1.0')).toBe('v1.1.0보다 커야 합니다');
  });
});
