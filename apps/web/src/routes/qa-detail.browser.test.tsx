import { defaultQaTcContent } from '@polaris/doc-model';
import type { QaCase } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import { renderAt } from '@/routes/testing/render-route';
import { useViewport } from '@/shared/testing/viewport';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_PATH = '/workspaces/polaris';
const MEMBERS_PATH = '/workspaces/polaris/members';
const LIST_PATH = '/workspaces/polaris/projects/ATLAS/qa-cases';
const SHELL: FakeShell = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

function qaCase(
  seq: number,
  name: string,
  extra: Partial<QaCase> = {},
): QaCase {
  return {
    id: '0193f6b0-0000-7000-8000-000000000010',
    seq,
    key: `QA-${seq}`,
    name,
    scale: 'full',
    status: 'first_test',
    dueOn: '2026-12-10',
    build: '1.4.0 (412)',
    refs: ['feat/login'],
    assignees: [
      {
        userId: '0193f6b0-0000-7000-8000-000000000001',
        name: '하늘',
      },
    ],
    createdBy: {
      userId: '0193f6b0-0000-7000-8000-000000000001',
      name: '하늘',
    },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...extra,
  };
}

interface DetailStub {
  item?: QaCase;
  items?: QaCase[];
  detailStatus?: number;
  detailDetail?: string;
  delayDetail?: boolean;
}

function stubQa(stub: DetailStub = {}) {
  const projects = readProjects(fakeProjects());
  const item = stub.item ?? qaCase(3, '공고 저장 · 회원가입 흐름');
  const items = stub.items ?? [item];
  stubShellApi(SHELL, (call: ApiCall): ApiReply | Promise<ApiReply> => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === MEMBERS_PATH) {
      return { body: { items: [] } };
    }
    if (call.path === LIST_PATH) {
      return { body: { items } };
    }
    if (call.path.endsWith('/tc-workbook')) {
      return {
        status: 404,
        body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
      };
    }
    if (call.path.startsWith(`${LIST_PATH}/by-seq/`)) {
      if (stub.delayDetail) {
        return new Promise(() => undefined);
      }
      if (stub.detailStatus !== undefined) {
        return {
          status: stub.detailStatus,
          body: { detail: stub.detailDetail ?? '상세 실패' },
        };
      }
      return { body: item };
    }
    return projects(call);
  });
}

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
    stubQa({ items: [qaCase(3, '공고 저장 · 회원가입 흐름')] });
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
    stubQa({ items: [qaCase(3, '공고 저장 · 회원가입 흐름')] });
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa`);
    await expect.element(screen.getByText('1차 테스트')).toBeVisible();
    const before = router.history.length;
    await screen.getByText('1차 테스트').click();
    await expect
      .element(
        screen.getByRole('heading', { name: 'QA-3 공고 저장 · 회원가입 흐름' }),
      )
      .toBeVisible();
    expect(router.history.length).toBe(before + 1);
  });

  it('키보드로 링크를 열 수 있다', async () => {
    stubQa({ items: [qaCase(3, '공고 저장 · 회원가입 흐름')] });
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
    await expect.element(screen.getByText('1차 테스트')).toBeVisible();
    await expect.element(screen.getByText(/대상 —/)).toBeVisible();
    await expect.element(screen.getByText(/담당 하늘/)).toBeVisible();
    await expect.element(screen.getByText(/지정 하늘/)).toBeVisible();
    await expect.element(screen.getByText(/빌드 —/)).toBeVisible();
    await expect.element(screen.getByText(/마감 —/)).toBeVisible();
    await expect.element(screen.getByText(/규모/)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/브랜치/)).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/QA/QA-3');
  });

  it('탭을 바꾸면 주소가 바뀌고 다른 탭 내용은 준비 중이다', async () => {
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
      .element(screen.getByRole('tabpanel', { name: '버그 리포트' }))
      .toHaveTextContent('준비 중');

    await screen.getByRole('tab', { name: '진행 · 확인' }).click();
    expect(router.state.location.search).toEqual({ tab: 'progress' });
    await expect
      .element(screen.getByRole('tabpanel', { name: '진행 · 확인' }))
      .toHaveTextContent('준비 중');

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
