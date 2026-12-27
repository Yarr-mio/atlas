import type { QaCase } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  filterQaCases,
  QA_ASSIGNEE_FILTER_ALL,
  QA_STATUS_FILTER,
} from '@/features/qa/lib/filter';

const HANEUL = '0193f6b0-0000-7000-8000-000000000001';
const SEOYEON = '0193f6b0-0000-7000-8000-000000000002';

function qaCase(
  name: string,
  status: QaCase['status'],
  assigneeId: string,
): QaCase {
  return {
    id: crypto.randomUUID(),
    seq: 1,
    key: 'QA-1',
    name,
    scale: 'full',
    status,
    dueOn: null,
    build: null,
    refs: [],
    targets: [],
    assignees: [{ userId: assigneeId, name: '담당' }],
    createdBy: { userId: assigneeId, name: '담당' },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  };
}

const PREPARING = qaCase('준비 건', 'preparing', HANEUL);
const ACTIVE = qaCase('진행 건', 'in_progress', HANEUL);
const FIRST = qaCase('1차 건', 'first_test', SEOYEON);
const SECOND = qaCase('2차 건', 'second_test', HANEUL);
const WAITING = qaCase('확인 건', 'awaiting_confirmation', SEOYEON);
const DONE = qaCase('끝난 건', 'done', HANEUL);
const ITEMS = [PREPARING, ACTIVE, FIRST, SECOND, WAITING, DONE];

describe('filterQaCases', () => {
  it('미완료는 나머지 상태를 모두 남기고 담당자로도 거른다', () => {
    const names = (assignee: string) =>
      filterQaCases(ITEMS, QA_STATUS_FILTER.active, assignee).map(
        (item) => item.name,
      );
    expect(names(QA_ASSIGNEE_FILTER_ALL)).toEqual([
      '준비 건',
      '진행 건',
      '1차 건',
      '2차 건',
      '확인 건',
    ]);
    expect(names(HANEUL)).toEqual(['준비 건', '진행 건', '2차 건']);
  });

  it('진행 중은 진행 중 건만 남긴다', () => {
    expect(
      filterQaCases(
        ITEMS,
        QA_STATUS_FILTER.inProgress,
        QA_ASSIGNEE_FILTER_ALL,
      ).map((item) => item.name),
    ).toEqual(['진행 건']);
  });

  it('상태 하나와 담당자로 거른다', () => {
    expect(
      filterQaCases(ITEMS, QA_STATUS_FILTER.done, QA_ASSIGNEE_FILTER_ALL).map(
        (item) => item.name,
      ),
    ).toEqual(['끝난 건']);
    expect(
      filterQaCases(ITEMS, QA_STATUS_FILTER.all, SEOYEON).map(
        (item) => item.name,
      ),
    ).toEqual(['1차 건', '확인 건']);
  });
});
