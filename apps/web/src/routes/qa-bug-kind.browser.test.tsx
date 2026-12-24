import type { QaBugDetail, QaBugFix } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import {
  BUG_AT,
  BUG_PATH,
  bugDetail,
  DEV,
  DOC_ID,
  JIEUN,
  ME,
  stubBugDetail,
} from '@/routes/testing/qa-bug-stub';
import { PROJECT_PATH } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';

const DETAIL = `${PROJECT_PATH}/qa/bugs/BUG-12`;
const MINE = { assignee: ME, createdBy: DEV } as const;

const FIX: QaBugFix = {
  id: '0193f6b0-0000-7000-8000-000000000201',
  round: 1,
  cause: '',
  action: '정렬 추가',
  extraAction: '마지막 정렬 저장',
  deploy: 'STG 1.4.1',
  links: [],
  via: null,
  verifier: JIEUN,
  failMemo: null,
  failEnvironment: null,
  failBy: null,
  createdBy: DEV,
  createdAt: BUG_AT,
};

function bodyOf(calls: readonly ApiCall[], action: string): unknown {
  return calls.find(({ path }) => path === `${BUG_PATH}/${action}`)?.body;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('개선 제안 상세', () => {
  useViewport({ width: 1280, height: 800 });

  it('원인 없이 반영을 남기고 2차 테스트 요청 대상을 고른다', async () => {
    const calls = stubBugDetail(
      bugDetail({ ...MINE, kind: 'improvement', status: 'fixing' }),
      (item) => ({
        ...item,
        status: 'awaiting_reverify',
        fixRound: 1,
        fixes: [FIX],
      }),
    );
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: '수정함' }).click();
    const dialog = screen.getByRole('dialog', { name: '수정함 · 1차 반영' });
    await expect.element(dialog.getByLabelText('원인')).not.toBeInTheDocument();
    await dialog.getByLabelText('내용').fill('정렬 추가');
    const target = dialog.getByRole('combobox', {
      name: '2차 테스트 요청 대상',
    });
    await expect.element(target).toHaveTextContent('민석 오빠 · 보고한 사람');
    await target.click();
    await dialog.getByRole('option', { name: '지은' }).click();
    await dialog.getByRole('button', { name: '수정함' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(bodyOf(calls, 'fix')).toMatchObject({
      cause: null,
      action: '정렬 추가',
      verifierId: JIEUN.userId,
    });
    await expect
      .element(screen.getByRole('heading', { name: '1차 반영' }))
      .toBeVisible();
    await expect
      .element(screen.getByText('유지: 마지막 정렬 저장'))
      .toBeVisible();
    await expect
      .element(screen.getByText('2차 테스트 요청: 지은'))
      .toBeVisible();
  });

  it('요청 대상이 아닌 팀원도 결과를 기록하고 담당 개발자에게는 없다', async () => {
    const waiting: Partial<QaBugDetail> = {
      kind: 'improvement',
      status: 'awaiting_reverify',
      fixRound: 1,
      fixes: [FIX],
    };
    const calls = stubBugDetail(
      bugDetail({ ...waiting, createdBy: JIEUN }),
      (item) => ({ ...item, status: 'done' }),
    );
    const { screen } = await renderAt(DETAIL);
    await expect.element(screen.getByText('요청 대상: 지은')).toBeVisible();
    await screen.getByRole('button', { name: '재검증 통과' }).click();
    await expect
      .poll(() => bodyOf(calls, 'reverify'))
      .toMatchObject({ result: 'pass' });
    await screen.unmount();

    stubBugDetail(bugDetail({ ...waiting, ...MINE }), (item) => item);
    const mine = await renderAt(DETAIL);
    await expect
      .element(mine.screen.getByRole('heading', { name: '1차 반영' }))
      .toBeVisible();
    await expect
      .element(mine.screen.getByRole('button', { name: '재검증 통과' }))
      .not.toBeInTheDocument();
  });
});

describe('장애 상세', () => {
  useViewport({ width: 1280, height: 800 });

  it('긴급 조치를 기록하면 수정 중이고 근본 조치는 기록 전으로 보인다', async () => {
    const calls = stubBugDetail(
      bugDetail({ ...MINE, kind: 'incident', status: 'awaiting_fix' }),
      (item) => ({ ...item, status: 'fixing', urgentAction: '캐시 무효화' }),
    );
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: '긴급 조치 기록' }).click();
    const dialog = screen.getByRole('dialog', { name: '긴급 조치 기록' });
    await dialog.getByLabelText('긴급 조치').fill('캐시 무효화');
    await dialog.getByRole('button', { name: '기록', exact: true }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(bodyOf(calls, 'urgent-action')).toEqual({ action: '캐시 무효화' });
    await expect.element(screen.getByText('조치: 캐시 무효화')).toBeVisible();
    await expect.element(screen.getByText('근본 조치: 기록 전')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '근본 조치 기록' }))
      .toBeVisible();
  });

  it('근본 조치를 기록하면 2차 테스트를 요청한다', async () => {
    const calls = stubBugDetail(
      bugDetail({
        ...MINE,
        kind: 'incident',
        status: 'fixing',
        rootAction: '번들 확인 단계',
      }),
      (item) => ({ ...item, status: 'awaiting_reverify' }),
    );
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: '근본 조치 기록' }).click();
    const dialog = screen.getByRole('dialog', {
      name: '근본 조치 기록 · 1차 해결',
    });
    await expect
      .element(dialog.getByLabelText('근본 조치', { exact: true }))
      .toHaveValue('번들 확인 단계');
    await dialog.getByRole('button', { name: '근본 조치 기록' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    const body = bodyOf(calls, 'fix');
    expect(body).toMatchObject({ cause: null, action: '번들 확인 단계' });
    expect(body).not.toHaveProperty('verifierId');
  });

  it('후속 절차에 개발 문서를 연결하고 뺀다', async () => {
    const calls = stubBugDetail(
      bugDetail({ kind: 'incident', status: 'done' }),
      (item, call) => {
        const { devDocIds } = call.body as { devDocIds: string[] };
        return {
          ...item,
          links: devDocIds.map((devDocId) => ({
            kind: 'dev_doc' as const,
            id: '0193f6b0-0000-7000-8000-000000000301',
            deleted: false,
            label: '배포 체크리스트',
            devDocId,
          })),
        };
      },
    );
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: '문서 연결' }).click();
    await screen.getByRole('button', { name: '배포 체크리스트' }).click();
    const link = screen.getByRole('link', { name: '배포 체크리스트' });
    await expect.element(link).toBeVisible();
    expect(bodyOf(calls, 'follow-up-docs')).toEqual({ devDocIds: [DOC_ID] });
    await screen
      .getByRole('button', { name: '배포 체크리스트 연결에서 빼기' })
      .click();
    await expect.element(link).not.toBeInTheDocument();
  });
});
