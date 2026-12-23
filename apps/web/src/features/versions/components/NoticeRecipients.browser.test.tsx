import { ErrorCode } from '@polaris/schema';
import type { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  type FakeNotices,
  fakeNotices,
  noticeOf,
  replyNotices,
} from '@/features/versions/testing/fake-notices';
import {
  changedVersions,
  openVersionList,
  versionId,
} from '@/features/versions/testing/version-list-harness';
import { createQueryClient } from '@/shared/query/query-client';
import type { FakeVersions } from '@/shared/testing/fake-versions';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';

const NOBODY = '알림 받을 사람 없음';
const LOAD_FAILED = '알림 받을 사람을 불러오지 못했습니다.';
const CONFLICT = 409;
const SAVE_PENDING =
  '아직 저장되지 않은 변경이 있습니다. 저장이 끝난 뒤 다시 시도해 주세요.';

let versions: FakeVersions;
let notices: FakeNotices;
let client: QueryClient;
let calls: ApiCall[];

const recipientCalls = () =>
  calls
    .map(({ path }) => path.split('/notice-recipients?')[1])
    .filter((query) => query !== undefined);

beforeEach(() => {
  versions = changedVersions();
  notices = fakeNotices();
  client = createQueryClient();
  calls = stubApi(
    (call) => replyNotices(versions, notices, call) ?? { status: 404 },
  );
});

describe('알림 받을 사람 (C13-1 · C13-3 · C15-3 · CD-25)', () => {
  it('새 버전 창과 복원 확인 창이 각각의 기준으로 받는 사람을 보인다', async () => {
    notices.people = [noticeOf('지은').person, noticeOf('준호').person];
    const { screen, list } = await openVersionList(client);
    await list.getByRole('button', { name: '새 버전' }).click();
    const create = screen.getByRole('dialog', { name: '새 버전' });
    const line = create.getByRole('region', { name: '알림 받을 사람' });
    await expect.element(line.getByText('지은')).toBeVisible();
    await expect.element(line.getByText('준호')).toBeVisible();
    expect(recipientCalls()).toEqual(['event=tag']);
    await create.getByRole('button', { name: '취소' }).click();

    await list.getByRole('button', { name: 'v1.0.0으로 복원' }).click();
    const confirm = screen.getByRole('dialog', {
      name: 'v1.0.0으로 복원할까요?',
    });
    await expect
      .element(
        confirm
          .getByRole('region', { name: '알림 받을 사람' })
          .getByText('지은'),
      )
      .toBeVisible();
    expect(recipientCalls().at(-1)).toBe(
      `event=restore&versionId=${versionId(versions, '1.0.0')}`,
    );
  });

  it('아무도 없으면 "알림 받을 사람 없음" 배지를 보이고 태그는 달린다(AC-CD-13)', async () => {
    const { screen, list } = await openVersionList(client);
    await list.getByRole('button', { name: '새 버전' }).click();
    const create = screen.getByRole('dialog', { name: '새 버전' });
    await expect.element(create.getByText(NOBODY)).toBeVisible();
    await create.getByLabelText('무엇을 바꿨나').fill('문구 정리');
    await create.getByLabelText('왜 바꿨나').fill('오탈자');
    await create.getByRole('button', { name: '태그 달기' }).click();
    await expect
      .element(list.getByText('v1.2.0', { exact: true }))
      .toBeVisible();
  });

  it('저장을 기다리는 중이라 거절되면 서버 문구를 보이고, 입력을 둔 채 다시 누를 수 있다', async () => {
    let pending = true;
    calls = stubApi((call) => {
      if (
        pending &&
        call.method === HttpMethod.Post &&
        call.path.endsWith('/versions')
      ) {
        return {
          status: CONFLICT,
          body: { code: ErrorCode.VersionSavePending, detail: SAVE_PENDING },
        };
      }
      return replyNotices(versions, notices, call) ?? { status: 404 };
    });
    const { screen, list } = await openVersionList(client);
    await list.getByRole('button', { name: '새 버전' }).click();
    const create = screen.getByRole('dialog', { name: '새 버전' });
    await create.getByLabelText('무엇을 바꿨나').fill('문구 정리');
    await create.getByLabelText('왜 바꿨나').fill('오탈자');
    const submit = create.getByRole('button', { name: '태그 달기' });
    await submit.click();
    await expect.element(create.getByText(SAVE_PENDING)).toBeVisible();
    await expect
      .element(create.getByLabelText('왜 바꿨나'))
      .toHaveValue('오탈자');

    pending = false;
    await submit.click();
    await expect
      .element(list.getByText('v1.2.0', { exact: true }))
      .toBeVisible();
  });

  it('불러오지 못해도 태그와 복원을 막지 않는다', async () => {
    notices.failing = true;
    const { screen, list } = await openVersionList(client);
    await list.getByRole('button', { name: '새 버전' }).click();
    const create = screen.getByRole('dialog', { name: '새 버전' });
    await expect.element(create.getByText(LOAD_FAILED)).toBeVisible();
    await create.getByLabelText('무엇을 바꿨나').fill('문구 정리');
    await create.getByLabelText('왜 바꿨나').fill('오탈자');
    await create.getByRole('button', { name: '태그 달기' }).click();
    await expect
      .element(list.getByText('v1.2.0', { exact: true }))
      .toBeVisible();

    await list.getByRole('button', { name: 'v1.0.0으로 복원' }).click();
    const confirm = screen.getByRole('dialog', {
      name: 'v1.0.0으로 복원할까요?',
    });
    await expect.element(confirm.getByText(LOAD_FAILED)).toBeVisible();
    await confirm.getByRole('button', { name: '복원', exact: true }).click();
    await expect.element(list.getByText('v1.0.0 · 변경 없음')).toBeVisible();
  });
});
