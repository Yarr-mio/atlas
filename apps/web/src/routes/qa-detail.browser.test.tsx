import { defaultQaTcContent } from '@polaris/doc-model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import {
  LIST_PATH,
  MEMBERS_PATH,
  PROJECT_PATH,
  qaCase,
  SHELL,
  stubQa,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { useViewport } from '@/shared/testing/viewport';

function pathname(router: { state: { location: { pathname: string } } }) {
  return router.state.location.pathname;
}

beforeEach(() => {
  stubQa();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('QA 건 상세', () => {
  useViewport({ width: 1280, height: 800 });

  it('행의 링크를 누르면 상세로 한 번만 이동한다', async () => {
    stubQa({
      items: [qaCase(3, '공고 저장 · 회원가입 흐름', { status: 'preparing' })],
    });
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa`);
    const link = screen.getByRole('link', {
      name: 'QA-3 공고 저장 · 회원가입 흐름',
    });
    await expect.element(link).toBeVisible();
    const before = router.history.length;
    await link.click();
    await expect
      .element(
        screen.getByRole('heading', { name: 'QA-3 공고 저장 · 회원가입 흐름' }),
      )
      .toBeVisible();
    expect(pathname(router)).toBe(`${PROJECT_PATH}/qa/QA-3`);
    expect(router.history.length).toBe(before + 1);
  });

  it('링크가 아닌 칸을 눌러도 상세로 간다', async () => {
    stubQa({
      items: [qaCase(3, '공고 저장 · 회원가입 흐름', { status: 'preparing' })],
    });
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa`);
    await expect.element(screen.getByText('준비')).toBeVisible();
    const before = router.history.length;
    await screen.getByText('준비').click();
    await expect
      .element(
        screen.getByRole('heading', { name: 'QA-3 공고 저장 · 회원가입 흐름' }),
      )
      .toBeVisible();
    expect(router.history.length).toBe(before + 1);
  });

  it('키보드로 링크를 열 수 있다', async () => {
    stubQa({
      items: [qaCase(3, '공고 저장 · 회원가입 흐름', { status: 'preparing' })],
    });
    const { screen } = await renderAt(`${PROJECT_PATH}/qa`);
    const link = screen.getByRole('link', {
      name: 'QA-3 공고 저장 · 회원가입 흐름',
    });
    await expect.element(link).toBeVisible();
    link.element().focus();
    await userEvent.keyboard('{Enter}');
    await expect
      .element(
        screen.getByRole('heading', { name: 'QA-3 공고 저장 · 회원가입 흐름' }),
      )
      .toBeVisible();
  });

  it('주소로 바로 열고 머리의 있는 값만 보인다', async () => {
    stubQa({
      item: qaCase(3, '공고 저장 · 회원가입 흐름', {
        dueOn: null,
        build: null,
        refs: [],
      }),
    });
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
    await expect
      .element(
        screen.getByRole('heading', { name: 'QA-3 공고 저장 · 회원가입 흐름' }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '진행 상태' }))
      .toHaveTextContent('1차 테스트');
    await expect.element(screen.getByText(/대상 —/)).toBeVisible();
    await expect.element(screen.getByText(/담당 하늘/)).toBeVisible();
    await expect.element(screen.getByText(/지정 하늘/)).toBeVisible();
    await expect.element(screen.getByText(/빌드/)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/마감/)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/규모/)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/브랜치/)).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/QA/QA-3');
  });

  it('상세 머리에는 저장된 테스트 대상 이름을 보인다', async () => {
    stubQa({
      item: qaCase(3, '공고 저장 · 회원가입 흐름', {
        refs: ['feat/login'],
        targets: [
          {
            documentId: '0193f6b0-0000-7000-8000-0000000000d1',
            itemKey: '0193f6b0-0000-7000-8000-0000000000d2',
            documentKind: 'prd',
            kind: 'requirement',
            label: '로그인',
            code: 'FR-01',
            deleted: false,
          },
        ],
      }),
    });
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
    await expect
      .element(screen.getByText(/대상 FR-01 · 로그인 · 담당 하늘 · 지정 하늘/))
      .toBeVisible();
    await expect
      .element(screen.getByText('FR-01 · 로그인'))
      .toHaveClass('text-text-accent');
    await expect
      .element(screen.getByText('feat/login'))
      .not.toBeInTheDocument();
  });

  it('담당자와 지정자는 진행 상태를 바꾼다', async () => {
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
    await expect.element(screen.getByText(/대상 —/)).toBeVisible();
    await expect
      .element(screen.getByText('feat/login'))
      .not.toBeInTheDocument();
    await screen.getByRole('button', { name: '진행 상태' }).click();
    await screen.getByRole('menuitemradio', { name: '2차 테스트' }).click();
    await expect
      .element(screen.getByRole('button', { name: '진행 상태' }))
      .toHaveTextContent('2차 테스트');
  });

  it('탭을 바꾸면 주소와 내용이 바뀐다', async () => {
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
    await expect
      .element(screen.getByRole('tab', { name: '테스트 케이스' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(screen.getByRole('button', { name: 'TC 생성' }))
      .toBeVisible();

    await expect
      .element(screen.getByRole('tab', { name: '시나리오' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('tab', { name: '파일' }))
      .not.toBeInTheDocument();

    await screen.getByRole('tab', { name: '버그 리포트' }).click();
    expect(router.state.location.search).toEqual({ tab: 'bugs' });
    await expect
      .element(screen.getByRole('tab', { name: '버그 리포트' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(
        screen
          .getByRole('tabpanel', { name: '버그 리포트' })
          .getByText('버그 리포트가 없습니다'),
      )
      .toBeVisible();

    await screen.getByRole('tab', { name: '진행 · 확인' }).click();
    expect(router.state.location.search).toEqual({ tab: 'progress' });
    await expect
      .element(
        screen
          .getByRole('tabpanel', { name: '진행 · 확인' })
          .getByText('배포 차단 TC 모두 통과'),
      )
      .toBeVisible();

    await screen.getByRole('tab', { name: '테스트 케이스' }).click();
    expect(router.state.location.search).toEqual({});
  });

  it('TC 생성 버튼을 누르면 모의 생성 응답 뒤 TC 편집 화면으로 넘어간다', async () => {
    const projects = readProjects(fakeProjects());
    const item = qaCase(3, '공고 저장 · 회원가입 흐름');
    let created = false;
    const workbook = {
      qaCaseId: item.id,
      version: 1,
      content: defaultQaTcContent(),
      collabName: `qa-tc:${item.id}`,
      createdBy: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedBy: item.createdBy,
      updatedAt: '2026-12-10T00:00:00.000Z',
      updatedActorKind: 'user',
      updatedViaGrantId: null,
    };
    const calls = stubShellApi(SHELL, (call: ApiCall): ApiReply => {
      if (call.path === TEAM_PATH) return { body: TEAM };
      if (call.path === MEMBERS_PATH) return { body: { items: [] } };
      if (call.path === LIST_PATH) return { body: { items: [item] } };
      if (call.path.endsWith('/tc-workbook')) {
        if (call.method === HttpMethod.Post) {
          created = true;
          return { body: workbook };
        }
        if (created) return { body: workbook };
        return {
          status: 404,
          body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
        };
      }
      if (call.path.startsWith(`${LIST_PATH}/by-seq/`)) return { body: item };
      return projects(call);
    });
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
    await screen.getByRole('button', { name: 'TC 생성' }).click();
    await expect.element(screen.getByText('TC를 불러오는 중')).toBeVisible();
    expect(screen.getByRole('button', { name: 'TC 생성' }).query()).toBeNull();
    expect(
      calls.filter(
        (call) =>
          call.method === HttpMethod.Post && call.path.endsWith('/tc-workbook'),
      ),
    ).toHaveLength(1);
  });

  it('모르는 탭 값은 테스트 케이스로 연다', async () => {
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/QA-3?tab=nope`);
    await expect
      .element(screen.getByRole('tab', { name: '테스트 케이스' }))
      .toHaveAttribute('aria-selected', 'true');
  });

  it('없는 번호와 잘못된 형식을 구분한다', async () => {
    stubQa({ detailStatus: 404, detailDetail: 'QA 건을 찾을 수 없습니다.' });
    const missing = await renderAt(`${PROJECT_PATH}/qa/QA-9`);
    await expect
      .element(missing.screen.getByText('QA 건을 찾을 수 없습니다'))
      .toBeVisible();
    expect(missing.screen.getByRole('alert').query()).toBeNull();

    await missing.screen.unmount();
    const invalid = await renderAt(`${PROJECT_PATH}/qa/QA-0`);
    await expect
      .element(invalid.screen.getByText('QA 번호 형식이 올바르지 않습니다'))
      .toBeVisible();
    await invalid.screen.unmount();
    const overflow = await renderAt(`${PROJECT_PATH}/qa/QA-2147483648`);
    await expect
      .element(overflow.screen.getByText('QA 번호 형식이 올바르지 않습니다'))
      .toBeVisible();
  });

  it('불러오는 동안 로딩을 보이고, 네트워크 오류는 없음과 다른 알림이다', async () => {
    stubQa({ delayDetail: true });
    const loading = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
    await expect
      .element(loading.screen.getByLabelText('QA 건을 불러오는 중'))
      .toBeVisible();
    await loading.screen.unmount();

    stubQa({ detailStatus: 500, detailDetail: '상세를 읽지 못했습니다.' });
    const failed = await renderAt(`${PROJECT_PATH}/qa/QA-3`);
    await expect
      .element(failed.screen.getByRole('alert'))
      .toHaveTextContent('상세를 읽지 못했습니다.');
  });
});
