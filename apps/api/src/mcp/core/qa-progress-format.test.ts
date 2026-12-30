import { randomUUID } from 'node:crypto';
import type { QaCompletion, QaTcHistoryPage } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { MCP_MAX_CHUNK_CHARS } from '@/mcp/core/chunking.ts';
import { capCompletion, capTcHistory } from '@/mcp/core/qa-progress-format.ts';
import { qaTcHistoryCursor } from '@/modules/qa-case/qa-tc-history.service.ts';

const NOW = '2026-12-30T00:00:00.000Z';
const HALF = '가'.repeat(MCP_MAX_CHUNK_CHARS / 2);

function group(values: string[]): QaTcHistoryPage['items'][number] {
  return {
    id: randomUUID(),
    actor: null,
    actorKind: 'user',
    viaGrantId: null,
    requestId: null,
    changedAt: NOW,
    items: values.map((afterValue) => ({
      sheetId: null,
      rowId: null,
      columnId: null,
      target: 'cell',
      field: null,
      changeType: 'edit',
      beforeValue: null,
      afterValue,
    })),
  };
}

describe('QA 진행 조회 응답 크기', () => {
  it('짧은 이력은 그대로 두고 서버 커서를 넘긴다', () => {
    const page = { items: [group(['값'])], nextCursor: 'next' };
    expect(capTcHistory(page)).toMatchObject({
      truncatedBySize: false,
      nextCursor: 'next',
      items: [{ itemsTotal: 1, itemsTruncated: false }],
    });
  });

  it('상한을 넘으면 마지막으로 담은 변경 다음부터 이어 읽는 커서를 준다', () => {
    const items = [group([HALF]), group([HALF]), group(['값'])];
    const capped = capTcHistory({ items, nextCursor: null });
    expect(capped.items).toHaveLength(1);
    expect(capped.truncatedBySize).toBe(true);
    expect(capped.nextCursor).toBe(qaTcHistoryCursor(items[0]!));
  });

  it('한 변경이 상한을 넘으면 칸을 자르고 전체 수를 알린다', () => {
    const capped = capTcHistory({
      items: [group([HALF, HALF, HALF])],
      nextCursor: null,
    });
    expect(capped.items[0]).toMatchObject({
      itemsTotal: 3,
      itemsTruncated: true,
    });
    expect(capped.items[0]?.items).toHaveLength(1);
  });

  it('완료 조건은 목록 앞부분과 최근 기록만 남기고 전체 수를 준다', () => {
    const completion: QaCompletion = {
      blockers: {
        met: false,
        passed: 0,
        total: 150,
        remaining: Array.from({ length: 150 }, (_, index) => ({
          key: `TC-${index}`,
          state: 'fail',
        })),
      },
      bugs: { met: true, open: [] },
      rounds: [],
      activities: Array.from({ length: 12 }, (_, index) => ({
        id: randomUUID(),
        type: 'completion_requested',
        actor: { userId: randomUUID(), name: '테스터' },
        memo: `메모 ${index}`,
        createdAt: NOW,
      })),
    };
    const capped = capCompletion(completion);
    expect(capped.blockers.remaining).toHaveLength(100);
    expect(capped.blockers.remainingTotal).toBe(150);
    expect(capped.activities).toHaveLength(10);
    expect(capped.activities.at(-1)?.memo).toBe('메모 11');
    expect(capped.activitiesTotal).toBe(12);
  });
});
