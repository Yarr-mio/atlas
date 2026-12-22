import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DOCS_PATH,
  fake,
  MENU,
  oneDoc,
  openDevDoc as openDoc,
  resetDevDocScreen,
  stubDevDocScreen as stubAll,
  topBarCrumbs,
  TRASH_PATH,
} from '@/routes/testing/dev-doc-screen-fakes';
import { HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

vi.mock('@hocuspocus/provider', async (importOriginal) =>
  (await import('@/routes/testing/dev-doc-provider')).fakeDevDocProvider(
    importOriginal,
  ),
);

beforeEach(resetDevDocScreen);

describe('개발 문서 화면 머리 · 경로 · 접속자 (W13-fix2 D1 · D2 · D5)', () => {
  useViewport({ width: 1440, height: 900 });

  it('상단 바 경로: 레포 1개면 별칭 없이, 2개면 별칭부터, 공통 문서는 `공통 문서`', async () => {
    fake.docs = oneDoc(1);
    stubAll();
    const first = await openDoc();
    await expect
      .poll(topBarCrumbs)
      .toEqual(['개발 문서', 'feat-21-chat-api', 'Design']);
    await first.screen.unmount();

    fake.docs = oneDoc(2);
    stubAll();
    const second = await openDoc();
    await expect
      .poll(topBarCrumbs)
      .toEqual(['개발 문서', 'BE', 'feat-21-chat-api', 'Design']);
    await second.screen.unmount();

    await openDoc(fake.docs.common[0]?.id);
    await expect.poll(topBarCrumbs).toEqual(['개발 문서', '공통 문서']);
  });

  it('제목 아래 사람용 · AI용 밑줄 탭, 상단 바에 함께 보는 팀원 아바타', async () => {
    fake.docs = oneDoc(1);
    stubAll();
    const { screen } = await openDoc();
    await expect
      .element(screen.getByRole('tab', { name: '사람용' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(screen.getByRole('button', { name: '함께 보는 팀원 1' }))
      .toBeVisible();
  });

  it('고정 문서는 `⋯` 메뉴가 없다(이름 바꾸기 · 휴지통 · 내보내기 없음)', async () => {
    fake.docs = oneDoc(1);
    stubAll();
    const { screen } = await openDoc(fake.docs.common[0]?.id);
    await expect
      .element(screen.getByRole('button', { name: MENU }))
      .not.toBeInTheDocument();
  });
});

describe('`⋯` 메뉴 이름 바꾸기 · 휴지통 (W11 결정 3 · 4)', () => {
  useViewport({ width: 1440, height: 900 });

  it('이름 바꾸기: 새 이름으로 바꾸면 창이 닫힌다', async () => {
    fake.docs = oneDoc(1);
    const calls = stubAll();
    const { screen } = await openDoc();
    await screen.getByRole('button', { name: MENU }).click();
    await screen.getByRole('menuitem', { name: '이름 바꾸기' }).click();
    const dialog = screen.getByRole('dialog', { name: '이름 바꾸기' });
    await dialog
      .getByRole('textbox', { name: '새 이름' })
      .fill('채팅 API 설계');
    await dialog.getByRole('button', { name: '바꾸기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(
      calls
        .filter(({ method }) => method === HttpMethod.Patch)
        .map(({ body }) => body),
    ).toEqual([{ title: '채팅 API 설계' }]);
  });

  it('링크 일부를 고치지 못하면 안내 · `다시 시도`로 같은 이름을 다시 보낸다', async () => {
    fake.docs = oneDoc(1);
    fake.linkResults = [false, true];
    const calls = stubAll();
    const { screen } = await openDoc();
    await screen.getByRole('button', { name: MENU }).click();
    await screen.getByRole('menuitem', { name: '이름 바꾸기' }).click();
    const dialog = screen.getByRole('dialog', { name: '이름 바꾸기' });
    await dialog.getByRole('textbox', { name: '새 이름' }).fill('새 이름');
    await dialog.getByRole('button', { name: '바꾸기' }).click();
    await expect
      .element(
        dialog.getByText('링크 일부를 고치지 못했습니다', { exact: false }),
      )
      .toBeVisible();

    await dialog.getByRole('button', { name: '다시 시도' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(
      calls
        .filter(({ method }) => method === HttpMethod.Patch)
        .map(({ body }) => body),
    ).toEqual([{ title: '새 이름' }, { title: '새 이름' }]);
  });

  it('휴지통으로 옮기면 개발 문서 첫 화면으로 가고 `되돌리기` 토스트로 되살린다', async () => {
    fake.docs = oneDoc(1);
    const calls = stubAll();
    const { screen, router } = await openDoc();
    const docId = fake.docs.branches[0]?.docs[0]?.id;
    await screen.getByRole('button', { name: MENU }).click();
    await screen.getByRole('menuitem', { name: '휴지통으로 옮기기' }).click();
    const dialog = screen.getByRole('dialog', { name: '휴지통으로 옮길까요?' });
    await dialog.getByRole('button', { name: '휴지통으로 옮기기' }).click();

    await expect.poll(() => router.state.location.pathname).toBe(DOCS_PATH);
    expect(
      calls.find(
        ({ path, method }) => path === TRASH_PATH && method === HttpMethod.Post,
      )?.body,
    ).toEqual({ kind: 'dev_document', targetId: docId });
    await expect
      .element(screen.getByText('문서를 휴지통으로 옮겼습니다'))
      .toBeVisible();
    await screen.getByRole('button', { name: '되돌리기' }).click();
    await expect
      .poll(() => calls.some(({ path }) => path.endsWith('/restore')))
      .toBe(true);
  });
});
