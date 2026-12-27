import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import { qaTcCollabName } from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { type ReactNode, StrictMode, useRef, useState } from 'react';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { EditQaCaseDialog } from '@/features/qa/components/EditQaCaseDialog';
import { QaCompletionDialog } from '@/features/qa/components/QaCompletionDialog';
import { QaReturnDialog } from '@/features/qa/components/QaReturnDialog';
import { QaTcBugReportButton } from '@/features/qa/components/QaTcBugReportButton';
import { QaTcDeleteDialog } from '@/features/qa/components/QaTcDeleteDialog';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { createQueryClient } from '@/shared/query/query-client';
import { stubApi } from '@/shared/testing/stub-api';

const ID = '0193f6b0-0000-7000-8000-000000000010';
const CELL = '시트에 쓴 값';
const OPEN = '창 열기';
const UNDO = '{ControlOrMeta>}z{/ControlOrMeta}';
const REDO = '{ControlOrMeta>}{Shift>}z{/Shift}{/ControlOrMeta}';
const SCOPE = { ws: 'polaris', projectKey: 'ATLAS', projectId: ID };
const noop = () => undefined;

interface DialogCase {
  title: string;
  field: string;
  dialog: (close: () => void) => ReactNode;
}

const TEXT_DIALOGS: DialogCase[] = [
  {
    title: '완료 요청',
    field: '남은 문제',
    dialog: (close) => (
      <QaCompletionDialog
        scope={{ ...SCOPE, qaCaseId: ID }}
        pending={false}
        error={null}
        onClose={close}
        onSubmit={noop}
      />
    ),
  },
  {
    title: '되돌리기',
    field: '이유 (선택)',
    dialog: (close) => (
      <QaReturnDialog
        pending={false}
        error={null}
        onClose={close}
        onSubmit={noop}
      />
    ),
  },
];

const BUTTON_DIALOGS = [
  {
    title: '행 삭제',
    dialog: (close: () => void) => (
      <QaTcDeleteDialog kind="row" onCancel={close} onConfirm={noop} />
    ),
  },
  {
    title: 'QA 건 수정',
    dialog: (close: () => void) => (
      <EditQaCaseDialog
        {...SCOPE}
        item={{
          id: ID,
          seq: 3,
          key: 'QA-3',
          name: '로그인 흐름',
          scale: 'full',
          status: 'first_test',
          dueOn: null,
          build: null,
          refs: [],
          targets: [],
          assignees: [{ userId: ID, name: '하늘' }],
          createdBy: { userId: ID, name: '하늘' },
          createdAt: '2026-12-10T00:00:00.000Z',
          updatedAt: '2026-12-10T00:00:00.000Z',
        }}
        onClose={close}
      />
    ),
  },
];

function Host({
  qaCaseId,
  dialog,
}: {
  qaCaseId: string;
  dialog: (close: () => void) => ReactNode;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <div ref={scope}>
      <QaTcEditor
        qaCaseId={qaCaseId}
        readOnly={false}
        collabUrl={inject('collabUrl')}
        undoScope={scope}
      />
      <button type="button" onClick={() => setOpen(true)}>
        {OPEN}
      </button>
      {open && dialog(() => setOpen(false))}
    </div>
  );
}

/** 셀 하나를 고친 시트와 그 되돌리기 범위 안에서 연 창 */
async function openOverSheet(dialog: DialogCase['dialog']) {
  stubApi(() => ({ status: 500, body: { detail: '없는 경로' } }));
  const qaCaseId = crypto.randomUUID();
  const doc = qaTcDocFromContent(defaultQaTcContent());
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <Host qaCaseId={qaCaseId} dialog={dialog} />,
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  const screen = await render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>
    </StrictMode>,
  );
  const written = () =>
    Object.values(projectQaTc(doc).sheets[0]!.rows[0]!.cells).includes(CELL);
  await screen.getByRole('textbox', { name: '1행 테스트 항목' }).click();
  await userEvent.keyboard(CELL);
  await userEvent.keyboard('{Tab}');
  await expect.poll(written).toBe(true);
  await screen.getByRole('button', { name: OPEN }).click();
  /** 되돌리기가 시트에 닿았다면 같은 자리에서 이미 바뀜 */
  const localCell = () =>
    screen
      .getByRole('textbox', { name: '1행 테스트 항목', includeHidden: true })
      .element().textContent;
  return { screen, written, localCell, done: () => provider.destroy() };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TC 시트 위에 연 창의 실행 취소', () => {
  it.each(TEXT_DIALOGS)(
    '$title 입력 칸의 실행 취소와 다시 실행은 글만 바꾼다',
    async ({ field, dialog }) => {
      const { screen, written, localCell, done } = await openOverSheet(dialog);
      const input = screen.getByLabelText(field);
      await input.click();
      await userEvent.keyboard('메모');
      await userEvent.keyboard(UNDO);
      await expect.element(input).not.toHaveValue('메모');
      expect(localCell()).toBe(CELL);
      await userEvent.keyboard(REDO);
      await expect.element(input).toHaveValue('메모');
      expect(localCell()).toBe(CELL);
      expect(written()).toBe(true);
      done();
    },
  );

  it('버그 리포트 쓰기 입력 칸의 실행 취소는 글만 바꾼다', async () => {
    const { screen, localCell, done } = await openOverSheet(() => (
      <QaTcBugReportButton
        ws={SCOPE.ws}
        projectKey={SCOPE.projectKey}
        qaCaseId={ID}
        sheetId={ID}
        rowId={ID}
        rowIndex={0}
        links={[]}
      />
    ));
    await screen.getByRole('button', { name: '버그 리포트 쓰기' }).click();
    const title = screen.getByLabelText('제목');
    await title.click();
    await userEvent.keyboard('메모');
    await userEvent.keyboard(UNDO);
    await expect.element(title).not.toHaveValue('메모');
    expect(localCell()).toBe(CELL);
    done();
  });

  it.each(BUTTON_DIALOGS)(
    '$title 버튼에 포커스가 있어도 시트를 되돌리지 않는다',
    async ({ dialog }) => {
      const { screen, localCell, done } = await openOverSheet(dialog);
      const cancel = screen.getByRole('button', { name: '취소' });
      (cancel.element() as HTMLElement).focus();
      await expect.element(cancel).toHaveFocus();
      await userEvent.keyboard(UNDO);
      expect(localCell()).toBe(CELL);
      done();
    },
  );

  it('창을 닫으면 연 버튼으로 돌아가고 시트의 실행 취소가 다시 동작한다', async () => {
    const { screen, written, done } = await openOverSheet(
      TEXT_DIALOGS[1]!.dialog,
    );
    await screen.getByRole('button', { name: '취소' }).click();
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('button', { name: OPEN }))
      .toHaveFocus();
    await userEvent.keyboard(UNDO);
    await expect.poll(written).toBe(false);
    done();
  });
});
