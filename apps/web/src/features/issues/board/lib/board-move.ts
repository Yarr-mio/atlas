import type {
  IssueBoard,
  IssueStatus,
  IssueSummary,
  MoveIssueInput,
} from '@/features/issues/board/contract';
import { BOARD_STATUSES } from '@/features/issues/lib/status';

export interface BoardColumn {
  status: IssueStatus;
  items: IssueSummary[];
}

/** 보드 열 다섯 개를 늘 같은 순서로(응답에 없는 열은 빈 열) */
export function boardColumns(board: IssueBoard | undefined): BoardColumn[] {
  return BOARD_STATUSES.map((status) => ({
    status,
    items:
      board?.columns.find((column) => column.status === status)?.issues ?? [],
  }));
}

/** 놓은 자리: 그 열에서 옮기는 카드를 뺀 목록의 몇 번째인지 */
export interface BoardDrop {
  issueId: string;
  status: IssueStatus;
  index: number;
}

export interface BoardMove {
  board: IssueBoard;
  input: MoveIssueInput;
}

function findCard(
  columns: readonly BoardColumn[],
  issueId: string,
): IssueSummary | undefined {
  for (const column of columns) {
    const card = column.items.find(({ id }) => id === issueId);
    if (card) {
      return card;
    }
  }
  return undefined;
}

function itemsOf(
  columns: readonly BoardColumn[],
  status: IssueStatus,
): IssueSummary[] {
  return columns.find((column) => column.status === status)?.items ?? [];
}

/** 놓은 자리의 앞(위) · 뒤(아래) 이슈 */
function neighbors(
  target: readonly IssueSummary[],
  at: number,
): Pick<MoveIssueInput, 'afterNumber' | 'beforeNumber'> {
  return {
    afterNumber: target[at - 1]?.number ?? null,
    beforeNumber: target[at]?.number ?? null,
  };
}

/** 열마다 카드를 빼고, 놓을 열에는 at 자리에 새 상태의 카드를 넣는다 */
function placed(
  columns: readonly BoardColumn[],
  card: IssueSummary,
  drop: { status: IssueStatus; at: number },
): IssueBoard {
  const moved = { ...card, status: drop.status };
  return {
    columns: columns.map((column) => {
      const rest = column.items.filter(({ id }) => id !== card.id);
      return column.status === drop.status
        ? {
            status: drop.status,
            issues: [...rest.slice(0, drop.at), moved, ...rest.slice(drop.at)],
          }
        : { status: column.status, issues: rest };
    }),
  };
}

/**
 * 카드 하나를 옮긴 보드와 서버에 보낼 값(새 상태 + 앞뒤 이슈). 같은 자리면 null.
 * 보드에서는 카드 하나의 rank만 바뀐다(서버가 앞뒤 사이 값을 정한다)
 */
export function moveOnBoard(
  board: IssueBoard | undefined,
  { issueId, status, index }: BoardDrop,
): BoardMove | null {
  const columns = boardColumns(board);
  const card = findCard(columns, issueId);
  if (!card) {
    return null;
  }
  const target = itemsOf(columns, status).filter(({ id }) => id !== issueId);
  const at = Math.max(0, Math.min(index, target.length));
  const from = itemsOf(columns, card.status).indexOf(card);
  if (card.status === status && from === at) {
    return null;
  }
  return {
    board: placed(columns, card, { status, at }),
    input: { status, ...neighbors(target, at) },
  };
}
