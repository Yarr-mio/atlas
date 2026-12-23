import type { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  dialogNamed,
  openList,
  renderVersionHarness,
} from '@/features/planning-document/testing/version-harness';
import { createQueryClient } from '@/shared/query/query-client';
import {
  type FakeVersions,
  fakeVersions,
  replyVersions,
} from '@/shared/testing/fake-versions';
import { stubApi } from '@/shared/testing/stub-api';

let server: FakeVersions;
let client: QueryClient;

const renderHarness = () => renderVersionHarness(client);

beforeEach(() => {
  server = fakeVersions();
  client = createQueryClient();
});

const APPROVER = '하늘';
const REVOKE_REASON = 'FR-03 결제 범위가 법무 검토에서 바뀜';

/** v1.0.0 하나가 현재 버전인 문서 */
function taggedOnce() {
  server.versions.push({
    id: crypto.randomUUID(),
    label: '1.0.0',
    current: true,
    createdAt: new Date().toISOString(),
    createdBy: server.user,
    changeSummary: null,
    changeReason: null,
    noteEditedBy: null,
    noteEditedAt: null,
    approval: null,
    notices: [],
  });
}

describe('버전 승인 (C13-4 · C13-5 · W09-05)', () => {
  it('승인자가 승인 → 승인됨 · 누가 · 언제, 머리 배지 → 이유 없이 취소 막힘 → 이유 쓰면 승인 전 + 취소 기록', async () => {
    server = fakeVersions({
      canApprove: true,
      user: { id: crypto.randomUUID(), name: APPROVER },
    });
    taggedOnce();
    stubApi((call) => replyVersions(server, call) ?? { status: 404 });
    const screen = await renderHarness();
    const header = screen.getByRole('banner');
    await expect.element(header.getByText('승인 전')).toBeVisible();

    const list = await openList(screen);
    const row = list.getByRole('listitem').nth(0);
    await expect.element(row.getByText('승인 전')).toBeVisible();
    await row.getByRole('button', { name: 'v1.0.0 승인' }).click();
    await expect.element(row.getByText('승인됨')).toBeVisible();
    await expect
      .element(row.getByText(new RegExp(`^승인 · ${APPROVER} · `)))
      .toBeVisible();
    await expect.element(header.getByText('승인됨')).toBeInTheDocument();

    await row.getByRole('button', { name: 'v1.0.0 승인 취소' }).click();
    const revoke = dialogNamed(screen, 'v1.0.0 승인을 취소할까요?');
    const confirm = revoke.getByRole('button', { name: '승인 취소' });
    await expect.element(confirm).toBeDisabled();
    await revoke.getByLabelText('취소 이유').fill('   ');
    await expect.element(confirm).toBeDisabled();
    await revoke.getByLabelText('취소 이유').fill(REVOKE_REASON);
    await confirm.click();

    expect(dialogNamed(screen, 'v1.0.0 승인을 취소할까요?').query()).toBeNull();
    await expect.element(row.getByText('승인 전')).toBeVisible();
    await expect
      .element(
        row.getByText(
          new RegExp(`^승인 취소 · ${APPROVER} · .* · ${REVOKE_REASON}$`),
        ),
      )
      .toBeVisible();
    await expect
      .element(row.getByRole('button', { name: 'v1.0.0 승인' }))
      .toBeVisible();
    await expect.element(header.getByText('승인 전')).toBeInTheDocument();
  });

  it('승인자가 아니면 `승인` 버튼이 없다(AC-CD-16)', async () => {
    taggedOnce();
    stubApi((call) => replyVersions(server, call) ?? { status: 404 });
    const screen = await renderHarness();
    const list = await openList(screen);
    const row = list.getByRole('listitem').nth(0);
    await expect.element(row.getByText('승인 전')).toBeVisible();
    await expect
      .element(row.getByRole('button', { name: 'v1.0.0 노트 수정' }))
      .toBeVisible();
    expect(row.getByRole('button', { name: /승인/ }).query()).toBeNull();
  });
});
