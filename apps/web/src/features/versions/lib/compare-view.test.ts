import type { VersionChange, VersionItem } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  changeName,
  countByKind,
  currentToNowSides,
  groupChanges,
  previousTagSides,
  restorableAfter,
  sideOptions,
} from '@/features/versions/lib/compare-view';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

function change(
  n: number,
  anchorKind: VersionChange['anchorKind'],
  kind: VersionChange['kind'],
): VersionChange {
  return {
    itemKey: id(n),
    anchorKind,
    kind,
    label: `항목 ${n}`,
    code: null,
    fields: [],
  };
}

function version(n: number, label: string, current = false): VersionItem {
  return {
    id: id(n),
    label,
    current,
    createdAt: '2026-12-20T00:00:00.000Z',
    createdBy: { id: id(9), name: '민석' },
    changeSummary: null,
    changeReason: null,
    noteEditedBy: null,
    noteEditedAt: null,
    approval: null,
    notices: [],
  };
}

const CHANGES = [
  change(1, 'requirement', 'updated'),
  change(2, 'section', 'added'),
  change(3, 'requirement', 'moved'),
];

describe('버전 비교 화면 계산', () => {
  it('종류별 수를 세고, anchor 종류별로 묶되 절이 FR보다 위다', () => {
    expect(countByKind(CHANGES)).toEqual({
      added: 1,
      updated: 1,
      moved: 1,
      deleted: 0,
    });
    expect(
      groupChanges(CHANGES, 'all').map((group) => group.anchorKind),
    ).toEqual(['section', 'requirement']);
    expect(groupChanges(CHANGES, 'moved')).toEqual([
      { anchorKind: 'requirement', changes: [CHANGES[2]] },
    ]);
  });

  it('이름은 "코드 · 이름", 둘 다 비면 "이름 없음"', () => {
    expect(changeName({ code: 'FR-01', label: '공고 저장' })).toBe(
      'FR-01 · 공고 저장',
    );
    expect(changeName({ code: null, label: '' })).toBe('이름 없음');
  });

  it('행 `비교`는 직전 태그 → 이 태그, 첫 태그는 없음. `지금과 비교`는 현재 버전 → 지금', () => {
    const versions = [
      version(3, '1.1.0'),
      version(2, '1.0.1', true),
      version(1, '1.0.0'),
    ];
    expect(previousTagSides(versions, id(3))).toEqual({
      from: id(2),
      to: id(3),
    });
    expect(previousTagSides(versions, id(1))).toBeNull();
    expect(currentToNowSides(versions)).toEqual({ from: id(2), to: 'now' });
    expect(currentToNowSides([])).toBeNull();
    expect(sideOptions(versions).map((option) => option.label)).toEqual([
      '지금 · v1.0.1에서 변경 중',
      'v1.1.0',
      'v1.0.1',
      'v1.0.0',
    ]);
  });

  it('머리 복원은 "이후"가 현재 아닌 태그일 때만 그 버전', () => {
    const versions = [version(2, '1.0.1', true), version(1, '1.0.0')];
    expect(restorableAfter(versions, { from: id(2), to: id(1) })).toBe(
      versions[1],
    );
    expect(restorableAfter(versions, { from: id(1), to: id(2) })).toBeNull();
    expect(restorableAfter(versions, { from: id(2), to: 'now' })).toBeNull();
  });
});
