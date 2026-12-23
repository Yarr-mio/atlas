import type { VersionItem } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  requestedSides,
  VersionView,
} from '@/features/versions/lib/version-view-request';

const version = (id: string, label: string) => ({ id, label }) as VersionItem;
const VERSIONS = [version('b', '1.0.3'), version('a', '1.0.2')];

describe('받은함에서 온 비교 요청', () => {
  it('복원처럼 앞 버전 번호가 더 커도 앞 → 뒤 순서를 지킨다', () => {
    const request = {
      view: VersionView.Compare,
      fromLabel: '1.0.3',
      versionId: 'a',
    } as const;
    expect(requestedSides(VERSIONS, request)).toEqual({ from: 'b', to: 'a' });
  });

  it('앞 버전이 없거나 목록에 없거나 응답 보기면 비교하지 않는다', () => {
    const compare = { view: VersionView.Compare, versionId: 'a' } as const;
    expect(
      requestedSides(VERSIONS, { ...compare, fromLabel: null }),
    ).toBeNull();
    expect(
      requestedSides(VERSIONS, { ...compare, fromLabel: '9.0.0' }),
    ).toBeNull();
    expect(
      requestedSides(VERSIONS, {
        view: VersionView.Responses,
        versionId: 'a',
        event: 'tag',
      }),
    ).toBeNull();
    expect(requestedSides(VERSIONS, undefined)).toBeNull();
  });
});
