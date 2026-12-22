import { describe, expect, it } from 'vitest';
import {
  peersAt,
  type QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';

const sheetId = '0193f6b0-0000-7000-8000-000000000001';
const rowA = '0193f6b0-0000-7000-8000-000000000002';
const rowB = '0193f6b0-0000-7000-8000-000000000003';
const columnId = '0193f6b0-0000-7000-8000-000000000004';

function peer(
  clientId: number,
  userId: string,
  rowId: string,
  color: QaTcPeerSelection['color'],
): QaTcPeerSelection {
  return {
    clientId,
    userId,
    name: userId,
    color,
    selection: { sheetId, rowId, columnId },
  };
}

describe('TC 작성 위치', () => {
  it('같은 셀에 있는 같은 사용자의 연결은 한 번만 표시한다', () => {
    const peers = [
      peer(1, 'user-a', rowA, 'violet'),
      peer(2, 'user-a', rowA, 'violet'),
      peer(3, 'user-b', rowA, 'amber'),
    ];
    const here = peersAt(peers, { sheetId, rowId: rowA, columnId });
    expect(here.map((item) => [item.userId, item.color])).toEqual([
      ['user-a', 'violet'],
      ['user-b', 'amber'],
    ]);
  });

  it('서로 다른 셀에 있는 같은 사용자의 위치는 각각 같은 색으로 남는다', () => {
    const peers = [
      peer(1, 'user-a', rowA, 'violet'),
      peer(2, 'user-a', rowB, 'violet'),
    ];
    expect(
      peersAt(peers, { sheetId, rowId: rowA, columnId }).map(
        (item) => item.color,
      ),
    ).toEqual(['violet']);
    expect(
      peersAt(peers, { sheetId, rowId: rowB, columnId }).map(
        (item) => item.color,
      ),
    ).toEqual(['violet']);
  });
});
