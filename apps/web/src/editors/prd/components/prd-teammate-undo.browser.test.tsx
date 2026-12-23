import { selectPrdTable, setPrdCell } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import * as Y from 'yjs';
import { openPrd } from '@/editors/prd/testing/prd-page';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { nextUndoStep } from '@/shared/testing/undo-step';

const TEAMMATE = 'teammate';
const TEAMMATE_NEEDS = '팀원이 쓴 니즈';

/** 같은 내용을 연 팀원 문서. 한쪽을 고치면 다른 쪽에 바로 간다 */
function teammateOf(doc: Y.Doc): Y.Doc {
  const theirs = new Y.Doc();
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(doc), TEAMMATE);
  const relay = (from: Y.Doc, to: Y.Doc) =>
    from.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin !== TEAMMATE) {
        Y.applyUpdate(to, update, TEAMMATE);
      }
    });
  relay(doc, theirs);
  relay(theirs, doc);
  return theirs;
}

describe('요구사항 표 동시 편집', () => {
  it('팀원이 고친 내 행을 지운 뒤 ⌘Z로 팀원 내용째 되살린다(C-10)', async () => {
    const { doc, screen } = await openPrd();
    const theirs = teammateOf(doc);
    const table = screen.getByRole('table', { name: '대상 사용자' });
    await screen.getByRole('button', { name: '사용자 추가' }).click();
    await expect.poll(() => selectPrdTable(theirs, 'users')).toHaveLength(1);
    const rowId = selectPrdTable(theirs, 'users')[0]!.id;
    setPrdCell(theirs, { rowId, column: 'needs' }, TEAMMATE_NEEDS);
    await expect
      .element(table.getByRole('textbox', { name: '1행 주요 니즈' }))
      .toHaveTextContent(TEAMMATE_NEEDS);

    await nextUndoStep();
    await table.getByRole('button', { name: '1행 삭제' }).click();
    await screen
      .getByRole('dialog', { name: '행을 삭제할까요?' })
      .getByRole('button', { name: '삭제' })
      .click();
    await expect.poll(() => selectPrdTable(doc, 'users')).toHaveLength(0);

    await userEvent.keyboard(UNDO_KEYS);
    await expect
      .poll(() => selectPrdTable(theirs, 'users')[0]?.cells.needs)
      .toBe(TEAMMATE_NEEDS);
  });
});
