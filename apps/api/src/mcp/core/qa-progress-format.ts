import type { QaCompletion, QaTcHistoryPage } from '@polaris/schema';
import { MCP_MAX_CHUNK_CHARS } from '@/mcp/core/chunking.ts';
import { qaTcHistoryCursor } from '@/modules/qa-case/qa-tc-history.service.ts';

const COMPLETION_ITEMS_MAX = 100;
const COMPLETION_ACTIVITIES_MAX = 10;

type HistoryGroup = QaTcHistoryPage['items'][number];

/** 완료 조건의 긴 목록을 상한까지만 남김, 기록은 최근 것 우선 */
export function capCompletion(completion: QaCompletion) {
  const { blockers, bugs, rounds, activities } = completion;
  const first = <T>(items: readonly T[]) =>
    items.slice(0, COMPLETION_ITEMS_MAX);
  return {
    blockers: {
      ...blockers,
      remaining: first(blockers.remaining),
      remainingTotal: blockers.remaining.length,
    },
    bugs: { ...bugs, open: first(bugs.open), openTotal: bugs.open.length },
    rounds: rounds.map((round) => ({
      ...round,
      bugs: first(round.bugs),
      bugsTotal: round.bugs.length,
    })),
    activities: activities.slice(-COMPLETION_ACTIVITIES_MAX),
    activitiesTotal: activities.length,
  };
}

function capGroup(group: HistoryGroup) {
  const items: HistoryGroup['items'] = [];
  let usedChars = 0;
  for (const item of group.items) {
    usedChars += JSON.stringify(item).length;
    if (items.length > 0 && usedChars > MCP_MAX_CHUNK_CHARS) {
      break;
    }
    items.push(item);
  }
  return {
    ...group,
    items,
    itemsTotal: group.items.length,
    itemsTruncated: items.length < group.items.length,
  };
}

/** TC 변경 이력을 응답 크기 상한 안으로 자름, 남은 변경은 커서로 이어 읽음 */
export function capTcHistory(page: QaTcHistoryPage) {
  const items: ReturnType<typeof capGroup>[] = [];
  let usedChars = 0;
  for (const group of page.items) {
    const capped = capGroup(group);
    usedChars += JSON.stringify(capped).length;
    if (items.length > 0 && usedChars > MCP_MAX_CHUNK_CHARS) {
      break;
    }
    items.push(capped);
  }
  const last = items.at(-1);
  const truncatedBySize = items.length < page.items.length;
  return {
    items,
    truncatedBySize,
    nextCursor:
      truncatedBySize && last ? qaTcHistoryCursor(last) : page.nextCursor,
  };
}
