import { describe, expect, it } from 'vitest';
import { patchedBody } from '@/modules/qa-case/qa-bug-patch.ts';

const STORED = {
  kind: 'bug',
  title: '저장된 제목',
  featureArea: '홈',
  severity: 'major',
  urgent: true,
  environment: 'stg',
  ownerPart: 'backend',
  deviceInfo: 'iPhone',
  repro: 'always',
  reproSteps: '저장된 절차',
  expectedResult: null,
  actualResult: null,
  currentUi: null,
  expectedAfter: null,
  wantedChange: null,
  requestReason: null,
  keepImpact: null,
} as const;

describe('patchedBody', () => {
  it('보낸 칸만 바꾸고 나머지는 저장된 값을 쓴다', () => {
    expect(
      patchedBody(STORED, { kind: 'bug', title: '새 제목', reproSteps: null }),
    ).toEqual({ ...STORED, title: '새 제목', reproSteps: null });
  });

  it('값이 undefined인 칸은 보내지 않은 것으로 본다', () => {
    expect(
      patchedBody(STORED, {
        kind: 'bug',
        title: undefined,
        deviceInfo: undefined,
      }),
    ).toMatchObject({ title: STORED.title, deviceInfo: STORED.deviceInfo });
  });

  it('연결과 첨부는 보낸 것만 담는다', () => {
    expect(patchedBody(STORED, { kind: 'bug' })).not.toHaveProperty('links');
    expect(patchedBody(STORED, { kind: 'bug', links: [] }).links).toEqual([]);
  });

  it('종류가 다르면 거절한다', () => {
    expect(() => patchedBody(STORED, { kind: 'improvement' })).toThrow(
      '리포트 종류는 바꿀 수 없습니다.',
    );
  });
});
