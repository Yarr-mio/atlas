import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { DocHeader } from '@/features/planning-document/components/DocHeader';
import {
  useVersionDialogs,
  useVersionStatus,
  VersionDialogs,
} from '@/features/versions';
import { wsKeys } from '@/shared/query/keys';
import { createQueryClient } from '@/shared/query/query-client';
import {
  type FakeVersions,
  fakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';

const WS = 'polaris';
const DOC_ID = '0192f0a0-0000-7000-8000-000000000003';
const NEW_VERSION = '새 버전';
const TAG = '태그 달기';
const SUMMARY = 'FR-02 추가';
const REASON = '가입 흐름 보완';

/** 저장 지연(저장되지 않은 편집)을 테스트가 바꾼다 */
const editing = { setUnsaved: (_unsaved: boolean) => {} };

/** 기획 문서 화면(PlanningDocumentPage)처럼 머리와 버전 창을 잇는다 */
function Harness() {
  const status = useVersionStatus(DOC_ID);
  const dialogs = useVersionDialogs();
  const [unsaved, setUnsaved] = useState(false);
  useEffect(() => {
    editing.setUnsaved = setUnsaved;
  }, []);
  return (
    <>
      <DocHeader
        kind="prd"
        version={status}
        onNewVersion={dialogs.openTag}
        onOpenVersions={dialogs.openList}
      />
      <VersionDialogs
        documentId={DOC_ID}
        documentName="PRD"
        status={status}
        unsaved={unsaved}
        dialogs={dialogs}
      />
    </>
  );
}

let server: FakeVersions;
let client: QueryClient;

function renderHarness() {
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: '/w/$ws/p/$projectKey',
    component: Harness,
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [`/w/${WS}/p/ATLAS`] }),
  });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

/** 문서를 고쳐 저장한 뒤 저장 SSE가 버전 상태를 다시 읽게 한 것과 같다 */
async function editAndSave() {
  server.changing = true;
  await client.invalidateQueries({ queryKey: wsKeys.versions(WS, DOC_ID) });
}

beforeEach(() => {
  server = fakeVersions();
  client = createQueryClient();
});

type Screen = Awaited<ReturnType<typeof renderHarness>>;

const dialogNamed = (screen: Screen, name: string) =>
  screen.getByRole('dialog', { name });

async function openList(screen: Screen) {
  await screen.getByRole('button', { name: '문서 더보기' }).click();
  await screen.getByRole('menuitem', { name: '버전' }).click();
  return dialogNamed(screen, '버전');
}

describe('버전 태그 흐름 (C13 · C13-1 · W09-02)', () => {
  it('첫 태그 → 두 번째 태그 → 목록 → 작은 번호 오류 → 변경 없음 → 노트 수정', async () => {
    const calls = stubApi(
      (call) => replyVersions(server, call) ?? { status: 404 },
    );
    const screen = await renderHarness();
    const newVersion = screen.getByRole('button', { name: NEW_VERSION });

    await expect.element(newVersion).toBeEnabled();
    await newVersion.click();
    const first = dialogNamed(screen, NEW_VERSION);
    await expect
      .element(first.getByLabelText('버전 번호'))
      .toHaveValue('1.0.0');
    await first.getByRole('button', { name: TAG }).click();
    await expect
      .element(screen.getByText('v1.0.0', { exact: true }))
      .toBeVisible();
    expect(calls.find((call) => call.method === HttpMethod.Post)?.body).toEqual(
      { label: '1.0.0', changeSummary: '', changeReason: '' },
    );

    await editAndSave();
    await expect
      .element(screen.getByText('v1.0.0에서 변경 중', { exact: true }))
      .toBeVisible();
    await newVersion.click();
    const second = dialogNamed(screen, NEW_VERSION);
    await expect
      .element(second.getByLabelText('버전 번호'))
      .toHaveValue('1.1.0');
    const tagButton = second.getByRole('button', { name: TAG });
    await second.getByLabelText('무엇을 바꿨나').fill(SUMMARY);
    await expect.element(tagButton).toBeDisabled();
    await second.getByLabelText('왜 바꿨나').fill(REASON);
    await expect.element(tagButton).toBeEnabled();
    await tagButton.click();
    await expect
      .element(screen.getByText('v1.1.0', { exact: true }))
      .toBeVisible();
    await expect.element(newVersion).toBeDisabled();

    const list = await openList(screen);
    await expect.element(list.getByText('v1.1.0 · 변경 없음')).toBeVisible();
    await expect
      .element(list.getByRole('button', { name: NEW_VERSION }))
      .toBeDisabled();
    const rows = list.getByRole('listitem');
    await expect.element(rows.nth(0)).toHaveAccessibleName('v1.1.0');
    await expect.element(rows.nth(1)).toHaveAccessibleName('v1.0.0');
    await expect.element(rows.nth(0).getByText('현재')).toBeVisible();
    expect(rows.nth(1).getByText('현재').query()).toBeNull();
    await expect.element(rows.nth(0).getByText(SUMMARY)).toBeVisible();
    await expect
      .element(rows.nth(1).getByText('변경 노트 없음 · 첫 버전'))
      .toBeVisible();

    await editAndSave();
    await list.getByRole('button', { name: NEW_VERSION }).click();
    const third = dialogNamed(screen, NEW_VERSION);
    await third.getByLabelText('버전 번호').fill('1.0.5');
    await expect
      .element(third.getByText('v1.1.0보다 커야 합니다'))
      .toBeVisible();
    await expect
      .element(third.getByRole('button', { name: TAG }))
      .toBeDisabled();
    await third.getByRole('button', { name: '취소' }).click();
    expect(dialogNamed(screen, NEW_VERSION).query()).toBeNull();

    const latest = rows.nth(0);
    const editNote = latest.getByRole('button', { name: 'v1.1.0 노트 수정' });
    await expect.element(editNote).toBeVisible();
    await editNote.click();
    expect(editNote.query()).toBeNull();
    expect(latest.getByLabelText('버전 번호').query()).toBeNull();
    expect(latest.getByRole('button', { name: /삭제/ }).query()).toBeNull();
    const saveNote = latest.getByRole('button', { name: '노트 저장' });
    await expect.element(saveNote).toBeDisabled();
    await latest.getByLabelText('무엇을 바꿨나').fill('FR-02 문구 정리');
    await saveNote.click();
    await expect.element(latest.getByText('FR-02 문구 정리')).toBeVisible();
    await expect.element(latest.getByText(/^수정됨 · 민석 · /)).toBeVisible();
    await expect.element(latest).toHaveAccessibleName('v1.1.0');
  });

  it('저장되지 않은 편집이 있으면 저장 중 안내와 함께 `태그 달기`가 꺼지고, 저장되면 켜진다', async () => {
    stubApi((call) => replyVersions(server, call) ?? { status: 404 });
    const screen = await renderHarness();
    await expect
      .element(screen.getByRole('button', { name: NEW_VERSION }))
      .toBeEnabled();
    editing.setUnsaved(true);
    await screen.getByRole('button', { name: NEW_VERSION }).click();
    const dialog = dialogNamed(screen, NEW_VERSION);
    const tagButton = dialog.getByRole('button', { name: TAG });
    await expect.element(dialog.getByText(/^저장 중…/)).toBeVisible();
    await expect.element(tagButton).toBeDisabled();

    editing.setUnsaved(false);
    await expect.element(tagButton).toBeEnabled();
    expect(dialog.getByText(/^저장 중…/).query()).toBeNull();
  });

  it('한 번도 저장되지 않은 문서는 안내를 보이고 `태그 달기`를 끈다', async () => {
    server.saved = false;
    stubApi((call) => replyVersions(server, call) ?? { status: 404 });
    const screen = await renderHarness();
    await screen.getByRole('button', { name: NEW_VERSION }).click();
    const dialog = dialogNamed(screen, NEW_VERSION);
    await expect
      .element(
        dialog.getByText(
          '아직 저장된 내용이 없습니다. 내용을 입력한 뒤 버전을 다세요.',
        ),
      )
      .toBeVisible();
    await expect
      .element(dialog.getByRole('button', { name: TAG }))
      .toBeDisabled();
  });

  it('가장 큰 번호가 사전 버전이면 같은 core의 정식 번호를 제안한다', async () => {
    stubApi((call) => replyVersions(server, call) ?? { status: 404 });
    server.versions.push({
      id: crypto.randomUUID(),
      label: '1.2.0-beta.1',
      current: true,
      createdAt: new Date().toISOString(),
      createdBy: server.user,
      changeSummary: SUMMARY,
      changeReason: REASON,
      noteEditedBy: null,
      noteEditedAt: null,
    });
    server.changing = true;
    const screen = await renderHarness();
    await screen.getByRole('button', { name: NEW_VERSION }).click();
    const dialog = dialogNamed(screen, NEW_VERSION);
    await expect
      .element(dialog.getByLabelText('버전 번호'))
      .toHaveValue('1.2.0');
    const suggestions = dialog.getByRole('group', { name: '제안 번호' });
    for (const label of ['1.2.0', '1.2.1', '1.3.0', '2.0.0']) {
      await expect
        .element(suggestions.getByRole('button', { name: label, exact: true }))
        .toBeVisible();
    }
    await suggestions.getByRole('button', { name: '1.3.0' }).click();
    await expect
      .element(dialog.getByLabelText('버전 번호'))
      .toHaveValue('1.3.0');
  });
});
