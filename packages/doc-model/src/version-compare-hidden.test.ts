import type { DocItem, DocumentContent } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { compareVersions } from './version-compare.ts';

const id = (n: number) =>
  `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

const doc = (items: Record<string, DocItem>): DocumentContent => ({
  meta: { schemaVersion: 1 },
  items,
  links: {},
});

describe('버전 비교: 숨김 칸만 바뀐 항목 (C15-2)', () => {
  const SCREEN = id(1);
  const OTHER_SCREEN = id(3);
  const frame = {
    pos: 'a0',
    type: 'frame',
    name: '공고 상세',
    screenId: 'S-01',
  };
  const element = (pos: string, name: string, clickTarget: string) => ({
    pos,
    type: 'text',
    parent: SCREEN,
    name,
    text: '저장',
    clickAction: 'navigate',
    clickTarget,
  });
  const screens = (pos: string, name: string, clickTarget: string) =>
    doc({ [SCREEN]: frame, [id(2)]: element(pos, name, clickTarget) });

  it('화면 요소의 clickTarget만 바뀌면 결과에 없다', () => {
    expect(
      compareVersions(
        screens('a1', '저장 버튼', SCREEN),
        screens('a1', '저장 버튼', OTHER_SCREEN),
        'screens',
      ),
    ).toEqual([]);
  });

  it('이름과 clickTarget이 함께 바뀌면 변경에 이름 칸만 있다', () => {
    expect(
      compareVersions(
        screens('a1', '저장 버튼', SCREEN),
        screens('a1', '보관 버튼', OTHER_SCREEN),
        'screens',
      ),
    ).toEqual([
      expect.objectContaining({
        itemKey: id(2),
        kind: 'updated',
        fields: [
          {
            key: 'name',
            label: '이름',
            before: '저장 버튼',
            after: '보관 버튼',
          },
        ],
      }),
    ]);
  });

  it('순서와 clickTarget이 함께 바뀌면 이동이다', () => {
    expect(
      compareVersions(
        screens('a1', '저장 버튼', SCREEN),
        screens('a2', '저장 버튼', OTHER_SCREEN),
        'screens',
      ),
    ).toEqual([
      expect.objectContaining({ itemKey: id(2), kind: 'moved', fields: [] }),
    ]);
  });

  it('정책 행의 덮어쓰기 표시만 바뀌면 결과에 없다', () => {
    const table = id(20);
    const row = (mark?: string): Record<string, DocItem> => ({
      [table]: { pos: 'a0', type: 'policy_table', title: '저장 정책' },
      [id(1)]: {
        pos: 'a0',
        type: 'policy_row',
        table,
        ...(mark ? { overwriteMark: mark } : {}),
      },
    });
    expect(compareVersions(doc(row()), doc(row('agent')), 'policy')).toEqual(
      [],
    );
  });
});
