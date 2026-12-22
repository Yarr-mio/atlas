import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fake,
  MENU,
  oneDoc,
  openDevDoc as openDoc,
  resetDevDocScreen,
  stubDevDocScreen as stubAll,
} from '@/routes/testing/dev-doc-screen-fakes';
import { HttpStatus } from '@/shared/api-client';
import { HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

vi.mock('@hocuspocus/provider', async (importOriginal) =>
  (await import('@/routes/testing/dev-doc-provider')).fakeDevDocProvider(
    importOriginal,
  ),
);

beforeEach(resetDevDocScreen);

const SERVER_ERROR = 500;

describe('이름 바꾸기 · 휴지통의 빈틈 (W13-fix7)', () => {
  useViewport({ width: 1440, height: 900 });

  it('보고 있던 문서를 남이 휴지통으로 옮기면 볼 수 없는 문서 안내(I05), 서버 오류면 지금 안내', async () => {
    fake.docs = oneDoc(1);
    stubAll();
    const { screen, router } = await openDoc();
    fake.headStatus = HttpStatus.NotFound;
    await router.options.context.queryClient.invalidateQueries();
    await expect
      .element(
        screen.getByRole('heading', { name: '이 문서를 볼 수 없습니다' }),
      )
      .toBeVisible();
    await screen.unmount();

    fake.headStatus = null;
    const again = await openDoc();
    fake.headStatus = SERVER_ERROR;
    await again.router.options.context.queryClient.invalidateQueries();
    await expect
      .element(again.screen.getByText('문서를 불러오지 못했습니다.'))
      .toBeVisible();
  });

  it('되돌리기가 실패하면 알리고 휴지통 화면으로 갈 수 있다', async () => {
    fake.docs = oneDoc(1);
    fake.restoreStatus = SERVER_ERROR;
    stubAll();
    const { screen, router } = await openDoc();
    await screen.getByRole('button', { name: MENU }).click();
    await screen.getByRole('menuitem', { name: '휴지통으로 옮기기' }).click();
    await screen
      .getByRole('dialog', { name: '휴지통으로 옮길까요?' })
      .getByRole('button', { name: '휴지통으로 옮기기' })
      .click();
    await screen.getByRole('button', { name: '되돌리기' }).click();

    await expect
      .element(screen.getByText('되돌리지 못했습니다', { exact: false }))
      .toBeVisible();
    await screen.getByRole('button', { name: '휴지통 열기' }).click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe('/w/polaris/p/ATLAS/trash');
  });

  it('링크를 다 고치지 못한 채 창을 닫아도, 다시 열어 같은 이름으로 바꾸면 다시 요청한다', async () => {
    fake.docs = oneDoc(1);
    fake.linkResults = [false, true];
    const calls = stubAll();
    const { screen } = await openDoc();
    const openRename = async () => {
      await screen.getByRole('button', { name: MENU }).click();
      await screen.getByRole('menuitem', { name: '이름 바꾸기' }).click();
      return screen.getByRole('dialog', { name: '이름 바꾸기' });
    };
    const first = await openRename();
    await first.getByRole('textbox', { name: '새 이름' }).fill('새 이름');
    await first.getByRole('button', { name: '바꾸기' }).click();
    await expect
      .element(
        first.getByText(
          '나중에 같은 이름으로 다시 바꾸면 남은 링크를 고칩니다',
          {
            exact: false,
          },
        ),
      )
      .toBeVisible();
    await first.getByRole('button', { name: '닫기' }).last().click();
    await expect.element(first).not.toBeInTheDocument();

    const second = await openRename();
    const input = second.getByRole('textbox', { name: '새 이름' });
    const current = (input.element() as HTMLInputElement).value;
    await second.getByRole('button', { name: '바꾸기' }).click();
    await expect.element(second).not.toBeInTheDocument();
    const renames = calls.filter(({ method }) => method === HttpMethod.Patch);
    expect(renames.map(({ body }) => body)).toEqual([
      { title: '새 이름' },
      { title: current },
    ]);
  });
});
