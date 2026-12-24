import type { ContractKind } from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import {
  answersIn,
  at,
  type FakePlanChanges,
  fakePlanChanges,
  planChange,
  resolvesIn,
  stubPlanChanges,
  versionIdOf,
} from '@/routes/testing/plan-change-stub';
import { renderAt } from '@/routes/testing/render-route';
import type { ApiCall } from '@/shared/testing/stub-api';

/** 문서 화면으로 옮겨 가도 서버 없이 연결 중으로 남게 한다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  class FakeProvider {
    readonly awareness = null;
    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const START = '/w/polaris/p/ATLAS/qa/bugs';
const PRD_PATH = '/w/polaris/p/ATLAS/planning/prd';
const BELL = /^나에게 온 요청/;
const IME_KEY_CODE = 229;
const NOTE = '3일 늦어짐';

let server: FakePlanChanges;
let calls: ApiCall[];

beforeEach(() => {
  server = fakePlanChanges();
  calls = stubPlanChanges(server);
});

async function openInbox() {
  const { screen, router } = await renderAt(START);
  await screen.getByRole('button', { name: BELL }).click();
  const inbox = screen.getByRole('dialog', { name: '나에게 온 요청' });
  return { screen, router, inbox };
}

describe('받은함 기획 변경 (C17 · CD-23)', () => {
  it('변경 노트 · FR · 승인 전을 보이고, 변경 보기는 해결하지 않고 두 버전 비교를 연다(AC-CD-03)', async () => {
    server.items = [planChange(server)];
    const { screen, router, inbox } = await openInbox();
    const row = inbox.getByRole('listitem', {
      name: 'PRD v1.0.3 · FR-01 공고 저장',
    });
    await expect.element(row.getByText('기획 변경')).toBeVisible();
    await expect.element(row.getByText('승인 전')).toBeVisible();
    await expect.element(row.getByText('저장 버튼 이동')).toBeVisible();
    await expect.element(row.getByText('이유: 못 찾은 사례')).toBeVisible();

    await row.getByRole('button', { name: '변경 보기' }).click();
    const compare = screen.getByRole('dialog', { name: '버전 비교' });
    await expect.element(compare).toBeVisible();
    expect(router.state.location.pathname).toBe(PRD_PATH);
    await expect
      .poll(() => calls.map(({ path }) => path.split('/version-compare?')[1]))
      .toContain(
        `from=${versionIdOf(server, '1.0.2')}&to=${versionIdOf(server, '1.0.3')}`,
      );
    expect(resolvesIn(calls)).toEqual([]);
    await expect
      .element(screen.getByTestId('inbox-badge'))
      .toHaveTextContent('1');

    await compare
      .getByRole('button', { name: '버전 목록으로 돌아가기' })
      .click();
    await expect.element(compare).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('dialog', { name: '버전', exact: true }))
      .toBeVisible();
  });

  it('바뀐 FR에 이어진 엔드포인트 · 테이블을 칩으로 보인다(AC-CD-18)', async () => {
    const contract = (kind: ContractKind, label: string) => ({
      documentId: crypto.randomUUID(),
      itemKey: crypto.randomUUID(),
      devDocId: crypto.randomUUID(),
      kind,
      label,
    });
    server.items = [
      planChange(server, {
        items: [
          {
            itemKey: crypto.randomUUID(),
            code: 'FR-01',
            label: '공고 저장',
            kind: 'requirement',
            contracts: [
              contract('endpoint', 'POST /saves'),
              contract('erd_table', 'saved_posting'),
            ],
          },
        ],
      }),
    ];
    const { inbox } = await openInbox();
    const chips = inbox.getByRole('list', { name: '연결된 API · 테이블' });
    await expect.element(chips.getByText('POST /saves')).toBeVisible();
    await expect.element(chips.getByText('saved_posting')).toBeVisible();
  });

  it('복원은 어디서 어디로와 사유를 보인다(AC-CD-10)', async () => {
    server.items = [
      planChange(server, {
        event: 'restore',
        fromLabel: '1.0.3',
        label: '1.0.2',
        versionId: versionIdOf(server, '1.0.2'),
        restoreReason: '출시 범위 축소',
        approved: true,
      }),
    ];
    const { inbox } = await openInbox();
    const row = inbox.getByRole('listitem', {
      name: 'PRD v1.0.3 → v1.0.2로 되돌림 · FR-01 공고 저장',
    });
    await expect.element(row.getByText('사유: 출시 범위 축소')).toBeVisible();
    await expect.element(row.getByText('승인됨')).toBeVisible();
    expect(row.getByText('저장 버튼 이동').query()).toBeNull();
  });

  it('확인함을 누르면 해결되고, 해결됨 탭에서 반영함을 더 답할 수 있다', async () => {
    server.items = [planChange(server)];
    const { screen, inbox } = await openInbox();
    await inbox.getByRole('button', { name: '확인함' }).click();
    await expect
      .element(inbox.getByText('처리할 요청이 없습니다.'))
      .toBeVisible();
    await expect
      .element(screen.getByTestId('inbox-badge'))
      .not.toBeInTheDocument();
    expect(answersIn(calls)).toEqual([{ acknowledged: true }]);

    await inbox.getByRole('tab', { name: '해결됨' }).click();
    await inbox.getByRole('button', { name: '반영함' }).click();
    await expect
      .element(inbox.getByRole('button', { name: '반영함' }))
      .not.toBeInTheDocument();
    await expect.element(inbox.getByText('반영함')).toBeVisible();
    await expect.element(inbox.getByText('확인함')).toBeVisible();
    expect(answersIn(calls).at(-1)).toEqual({
      acknowledged: true,
      applied: true,
    });
  });

  it('응답에 실패하면 까닭을 보이고 메모와 항목을 그대로 둔다', async () => {
    server.items = [planChange(server)];
    server.failure = '잠시 뒤 다시 시도해 주세요';
    const { inbox } = await openInbox();
    await inbox.getByRole('button', { name: '일정 영향 있음' }).click();
    const note = inbox.getByRole('textbox', { name: '일정 영향 메모' });
    await note.fill(NOTE);
    await inbox.getByRole('button', { name: '보내기' }).click();
    await expect
      .element(inbox.getByRole('alert'))
      .toHaveTextContent('잠시 뒤 다시 시도해 주세요');
    await expect.element(note).toHaveValue(NOTE);

    server.failure = null;
    await inbox.getByRole('button', { name: '보내기' }).click();
    await expect
      .element(inbox.getByText('처리할 요청이 없습니다.'))
      .toBeVisible();
  });
});

describe('일정 영향 있음 (C17 · C17-1 · CD-23)', () => {
  it('메모가 비면 보내지 않고, 한글 조합 중 Enter는 무시하고, Enter로 한 번 보낸다', async () => {
    server.items = [planChange(server)];
    const { inbox } = await openInbox();
    await inbox.getByRole('button', { name: '일정 영향 있음' }).click();
    const note = inbox.getByRole('textbox', { name: '일정 영향 메모' });
    await expect.element(note).toHaveFocus();
    await expect
      .element(inbox.getByRole('button', { name: '확인함' }))
      .toBeDisabled();
    const refused = inbox.getByText('일정에 어떤 영향이 있는지 적어 주세요.');
    await note.fill('  ');
    await userEvent.keyboard('{Enter}');
    await expect.element(refused).toBeVisible();
    await inbox.getByRole('button', { name: '보내기' }).click();
    expect(answersIn(calls)).toEqual([]);

    await note.fill('');
    await expect.element(refused).not.toBeInTheDocument();
    await note.click();
    await cdp().send('Input.imeSetComposition', {
      text: NOTE,
      selectionStart: NOTE.length,
      selectionEnd: NOTE.length,
    });
    await cdp().send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: IME_KEY_CODE,
    });
    await cdp().send('Input.insertText', { text: NOTE });
    await expect.element(note).toHaveValue(NOTE);
    expect(answersIn(calls)).toEqual([]);

    await userEvent.keyboard('{Enter}');
    await expect
      .element(inbox.getByText('처리할 요청이 없습니다.'))
      .toBeVisible();
    expect(answersIn(calls)).toEqual([
      { acknowledged: true, scheduleImpactNote: NOTE },
    ]);
  });

  it('기획 담당이 일정 영향 항목을 열면 해결되고 그 버전의 응답 목록이 펼쳐진다(AC-CD-05)', async () => {
    const response = {
      acknowledgedAt: at(),
      appliedAt: null,
      scheduleImpactNote: NOTE,
    };
    server.items = [planChange(server, { response }, 'schedule_impact')];
    server.responses = [
      {
        ...response,
        event: 'tag',
        items: [],
        person: { id: crypto.randomUUID(), name: '지은' },
      },
    ];
    const { screen, inbox } = await openInbox();
    expect(inbox.getByRole('button', { name: '확인함' }).query()).toBeNull();
    await inbox
      .getByRole('button', { name: /일정 영향.*PRD v1\.0\.3.*"3일 늦어짐"/ })
      .click();
    const panel = screen.getByRole('region', { name: 'v1.0.3 변경 알림 1명' });
    await expect.element(panel.getByText(`메모 · ${NOTE}`)).toBeVisible();
    expect(resolvesIn(calls)).toHaveLength(1);
    expect(
      screen.getByRole('dialog', { name: '버전 비교' }).query(),
    ).toBeNull();
  });
});
