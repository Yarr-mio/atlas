import type { TrashItem, TrashList } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { TrashPage } from '@/features/trash/components/TrashPage';
import { TrashUndoToast } from '@/features/trash/components/TrashUndoToast';
import { useMoveToTrash } from '@/features/trash/hooks/use-move-to-trash';
import { renderWithQuery } from '@/shared/testing/render-with-query';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';
import { Button } from '@/ui';

const NO_CONTENT = 204;
const CREATED = 201;
const WS = 'polaris';
const KEY = 'ATLAS';
const TRASH = `/workspaces/${WS}/projects/${KEY}/trash`;
const DAY_MS = 86_400_000;
const RETENTION_DAYS = 30;
/** 피그마 F10 · H05(1280 × 800) */
const FIGMA = {
  width: 1280,
  height: 800,
  headerHeight: 87,
  cellInset: 16,
  purgeDialogWidth: 440,
};

function item(
  label: string,
  kind: TrashItem['kind'] = 'dev_document',
): TrashItem {
  const deletedAt = new Date();
  return {
    id: crypto.randomUUID(),
    kind,
    targetId: crypto.randomUUID(),
    label,
    deletedByName: '민석',
    deletedAt: deletedAt.toISOString(),
    purgeAt: new Date(
      deletedAt.getTime() + RETENTION_DAYS * DAY_MS,
    ).toISOString(),
  };
}

/** 목록은 store, 복원 · 영구 삭제는 store에서 뺀다 */
function trashApi(items: TrashItem[], canPurge: boolean) {
  let store = [...items];
  return stubApi((call) => {
    if (call.method === HttpMethod.Get && call.path === TRASH) {
      const body: TrashList = { items: store, canPurge };
      return { body };
    }
    const id = call.path.slice(TRASH.length + 1).replace('/restore', '');
    store = store.filter((entry) => entry.id !== id);
    return { status: NO_CONTENT };
  });
}

function Page() {
  return <TrashPage ws={WS} projectKey={KEY} teamName="Polaris 팀" />;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('F10 휴지통', () => {
  it('지운 항목을 이름 · 종류 · 사람 · 자동 삭제와 함께 보이고, 복원하면 목록에서 빠진다', async () => {
    const memo = item('2026-11-02-오래된-API-메모');
    const calls = trashApi([memo, item('ATLAS-7 중복 이슈', 'issue')], false);
    const screen = await renderWithQuery(<Page />);

    const table = screen.getByRole('table', { name: '휴지통' });
    await expect.element(table.getByText(memo.label)).toBeVisible();
    await expect
      .element(table.getByText('이슈', { exact: true }))
      .toBeVisible();
    await expect.element(table.getByText('30일 후').first()).toBeVisible();
    expect(
      screen.getByRole('button', { name: /영구 삭제/ }).all(),
    ).toHaveLength(0);

    await screen.getByRole('button', { name: `${memo.label} 복원` }).click();
    await expect.element(table.getByText(memo.label)).not.toBeInTheDocument();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: HttpMethod.Post,
        path: `${TRASH}/${memo.id}/restore`,
      }),
    );
  });

  it('복원 · 영구 삭제가 자동 삭제 열 바로 뒤에 붙고, 머리 높이가 피그마와 같다 (W3-D7)', async () => {
    await page.viewport(FIGMA.width, FIGMA.height);
    const memo = item('2026-11-02-오래된-API-메모');
    trashApi([memo], true);
    const screen = await renderWithQuery(<Page />);
    const restore = screen.getByRole('button', { name: `${memo.label} 복원` });
    await expect.element(restore).toBeVisible();

    const purgeColumn = screen
      .getByRole('table', { name: '휴지통' })
      .getByText('자동 삭제', { exact: true })
      .element()
      .getBoundingClientRect();
    const restoreLeft = restore.element().getBoundingClientRect().left;
    expect(restoreLeft - purgeColumn.right).toBe(FIGMA.cellInset);
    const header = screen.container.querySelector('header');
    expect(header?.getBoundingClientRect().height).toBe(FIGMA.headerHeight);
  });

  it('비어 있으면 빈 상태를 보인다 (I03)', async () => {
    trashApi([], false);
    const screen = await renderWithQuery(<Page />);
    await expect
      .element(screen.getByText('휴지통이 비어 있습니다'))
      .toBeVisible();
  });
});

describe('H05 영구 삭제 확인', () => {
  it('폭은 피그마와 같고(W3-D8), 취소하면 그대로, 확인하면 지우고 창을 닫는다', async () => {
    const memo = item('2026-11-10-검색-초안');
    const calls = trashApi([memo], true);
    const screen = await renderWithQuery(<Page />);
    const open = screen.getByRole('button', {
      name: `${memo.label} 영구 삭제`,
    });

    await open.click();
    const dialog = screen.getByRole('dialog', { name: '영구 삭제할까요?' });
    await expect.element(dialog.getByText(memo.label)).toBeVisible();
    await page.viewport(FIGMA.width, FIGMA.height);
    expect(dialog.element().getBoundingClientRect().width).toBe(
      FIGMA.purgeDialogWidth,
    );
    await dialog.getByRole('button', { name: '취소' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(calls.some((call) => call.method === HttpMethod.Delete)).toBe(false);

    await open.click();
    await dialog.getByRole('button', { name: '영구 삭제' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(screen.getByText('휴지통이 비어 있습니다'))
      .toBeVisible();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: HttpMethod.Delete,
        path: `${TRASH}/${memo.id}`,
      }),
    );
  });
});

/** 대상 화면(W11 · W13)의 삭제 버튼 자리 */
function MoveHarness({ targetId }: { targetId: string }) {
  const trash = useMoveToTrash(WS, KEY);
  return (
    <>
      <Button onClick={() => void trash.move('dev_document', targetId)}>
        삭제
      </Button>
      <TrashUndoToast moved={trash.moved} onUndo={() => void trash.undo()} />
    </>
  );
}

describe('I03 되돌리기 토스트', () => {
  it('옮기면 토스트가 뜨고, 되돌리기를 누르면 복원하고 닫힌다', async () => {
    const moved = item('회의록');
    const calls = stubApi((call) =>
      call.method === HttpMethod.Post && call.path === TRASH
        ? { status: CREATED, body: moved }
        : { status: NO_CONTENT },
    );
    const screen = await renderWithQuery(
      <MoveHarness targetId={moved.targetId} />,
    );

    await screen.getByRole('button', { name: '삭제' }).click();
    const toast = screen.getByRole('status');
    await expect
      .element(toast.getByText('문서를 휴지통으로 옮겼습니다'))
      .toBeVisible();
    expect(calls[0]?.body).toEqual({
      kind: 'dev_document',
      targetId: moved.targetId,
    });

    await toast.getByRole('button', { name: '되돌리기' }).click();
    await expect.element(toast).not.toBeInTheDocument();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: HttpMethod.Post,
        path: `${TRASH}/${moved.id}/restore`,
      }),
    );
  });
});
