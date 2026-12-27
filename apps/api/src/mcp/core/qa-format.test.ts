import { randomUUID } from 'node:crypto';
import type { QaBugDetail, QaBugReport } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  sliceBugDetailActivities,
  sliceBugReports,
} from '@/mcp/core/qa-format.ts';

const USER_ID = randomUUID();
const NOW = '2026-12-25T00:00:00.000Z';
const BIG_TEXT_LEN = 30_000;
const BIG_COMMENT_LEN = 3_900;
const BIG_COMMENT_COUNT = 15;
const NULL_KEYS = [
  'deviceInfo',
  'currentUi',
  'expectedAfter',
  'wantedChange',
  'requestReason',
  'keepImpact',
  'symptom',
  'impactScope',
  'followUp',
  'urgentAction',
  'rootAction',
  'assignee',
  'reproSteps',
  'expectedResult',
  'actualResult',
  'featureArea',
  'severity',
  'environment',
  'ownerPart',
  'repro',
  'qaCaseId',
  'qaCaseKey',
];

const makeReport = (overrides: Partial<QaBugReport> = {}): QaBugReport =>
  ({
    id: randomUUID(),
    seq: 1,
    key: 'BUG-1',
    kind: 'bug',
    title: '결제 오류',
    status: 'drafting',
    reopened: false,
    links: [],
    attachments: [],
    createdBy: { userId: USER_ID, name: '테스터' },
    createdAt: NOW,
    updatedAt: NOW,
    ...Object.fromEntries(NULL_KEYS.map((k) => [k, null])),
    ...overrides,
  }) as QaBugReport;

describe('qa-format bug pagination', () => {
  it('sliceBugReports는 응답 크기 상한을 넘으면 truncatedBySize를 설정한다', () => {
    const huge = '가'.repeat(BIG_TEXT_LEN);
    const page = sliceBugReports(
      [
        makeReport({ seq: 2, reproSteps: huge }),
        makeReport({ seq: 1, reproSteps: huge }),
      ],
      0,
      10,
    );
    expect(page).toMatchObject({
      returned: 1,
      truncatedBySize: true,
      hasMore: true,
      nextOffset: 1,
    });
  });

  it('sliceBugDetailActivities는 상세 활동 기록을 크기 상한 안으로 자른다', () => {
    const activities: QaBugDetail['activities'] = Array.from(
      { length: BIG_COMMENT_COUNT },
      (_, idx) => ({
        id: randomUUID(),
        actor: { userId: USER_ID, name: '테스터' },
        via: null,
        body: `댓글-${idx}-${'가'.repeat(BIG_COMMENT_LEN)}`,
        detail: null,
        createdAt: NOW,
      }),
    );
    const detail: QaBugDetail = {
      ...makeReport(),
      assignedBy: null,
      fixRound: 0,
      fixes: [],
      activities,
    };
    const sliced = sliceBugDetailActivities(detail, 0, BIG_COMMENT_COUNT);
    expect(sliced.activitiesPage.truncatedBySize).toBe(true);
    expect(sliced.activitiesPage.hasMore).toBe(true);
    expect(sliced.activitiesPage.nextOffset).toBeGreaterThan(0);
  });
});
