import type { Member, Project, QaCase } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderQaList } from '@/features/qa/testing/render-qa-list';
import { fakeProjects } from '@/shared/testing/fake-projects';
import {
  HttpMethod,
  stubApi,
  type ApiCall,
  type ApiReply,
} from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const WS = 'polaris';
const KEY = 'ATLAS';
const TEAM_NAME = 'Polaris 팀';
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: WS,
  name: TEAM_NAME,
  role: 'owner' as const,
};
const HANEUL: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
  email: 'haneul@example.com',
  avatarUrl: null,
  role: 'member',
};
const SEOYEON: Member = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '서연',
  email: 'seoyeon@example.com',
  avatarUrl: null,
  role: 'member',
};

function qaCase(
  seq: number,
  name: string,
  status: QaCase['status'],
  assignee: Member,
): QaCase {
  return {
    id: crypto.randomUUID(),
    seq,
    key: `QA-${seq}`,
    name,
    scale: 'full',
    status,
    dueOn: '2026-12-10',
    build: null,
    refs: [],
    assignees: [{ userId: assignee.userId, name: assignee.name }],
    createdBy: { userId: assignee.userId, name: assignee.name },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  };
}

function atlasProject(): Project {
  const found = fakeProjects()
    .get(WS)
    ?.find((item) => item.key === KEY);
  if (!found) {
    throw new Error('ATLAS 프로젝트가 없다');
  }
  return found;
}

interface ListStub {
  items?: QaCase[];
  listStatus?: number;
  listDetail?: string;
  delayList?: boolean;
}

function listReply(stub: ListStub): ApiReply | Promise<ApiReply> {
  if (stub.delayList) {
    return new Promise(() => undefined);
  }
  if (stub.listStatus !== undefined) {
    return {
      status: stub.listStatus,
      body: { detail: stub.listDetail ?? '목록 실패' },
    };
  }
  return { body: { items: stub.items ?? [] } };
}

function stubList(stub: ListStub = {}) {
  const project = atlasProject();
  const listPath = `/workspaces/${WS}/projects/${KEY}/qa-cases`;
  stubApi((call: ApiCall): ApiReply | Promise<ApiReply> => {
    if (call.method !== HttpMethod.Get) {
      return { status: 500, body: { detail: '예상하지 않은 요청' } };
    }
    if (call.path === `/workspaces/${WS}/projects/${KEY}`) {
      return { body: project };
    }
    if (call.path === `/workspaces/${WS}`) {
      return { body: TEAM };
    }
    if (call.path === `/workspaces/${WS}/members`) {
      return { body: { items: [HANEUL, SEOYEON] } };
    }
    if (call.path === listPath) {
      return listReply(stub);
    }
    return { status: 500, body: { detail: `없는 경로 ${call.path}` } };
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('L01 QA 건 목록', () => {
  useViewport({ width: 1280, height: 800 });

  it('진행 중 건을 보이고 완료 건은 기본 필터에서 뺀다', async () => {
    stubList({
      items: [
        qaCase(2, '로그인 흐름', 'first_test', HANEUL),
        qaCase(1, '끝난 건', 'done', SEOYEON),
      ],
    });
    const { screen } = await renderQaList({
      ws: WS,
      projectKey: KEY,
      teamName: TEAM_NAME,
    });
    await expect
      .element(screen.getByRole('heading', { name: 'QA 건' }))
      .toBeVisible();
    const table = screen.getByRole('table', { name: 'QA 건' });
    await expect.element(table.getByText('키')).toBeVisible();
    await expect.element(table.getByText('제목')).toBeVisible();
    await expect.element(table.getByText('TC')).toBeVisible();
    await expect.element(table.getByText('열린 버그')).toBeVisible();
    await expect.element(table.getByText('QA-2')).toBeVisible();
    await expect.element(table.getByText('로그인 흐름')).toBeVisible();
    await expect.element(table.getByText('1차 테스트')).toBeVisible();
    await expect.element(table.getByText('12/10')).toBeVisible();
    await expect.element(table.getByText('끝난 건')).not.toBeInTheDocument();
  });

  it('상태와 담당자로 거르고, 결과가 없으면 안내한다', async () => {
    stubList({
      items: [
        qaCase(2, '로그인 흐름', 'first_test', HANEUL),
        qaCase(1, '끝난 건', 'done', SEOYEON),
      ],
    });
    const { screen } = await renderQaList({
      ws: WS,
      projectKey: KEY,
      teamName: TEAM_NAME,
    });
    await expect
      .element(screen.getByRole('table', { name: 'QA 건' }))
      .toBeVisible();

    await screen.getByRole('combobox', { name: '상태' }).click();
    await screen.getByRole('option', { name: '상태: 완료' }).click();
    await expect.element(screen.getByText('끝난 건')).toBeVisible();
    await expect
      .element(screen.getByText('로그인 흐름'))
      .not.toBeInTheDocument();

    await screen.getByRole('combobox', { name: '담당' }).click();
    await screen.getByRole('option', { name: '담당: 하늘' }).click();
    await expect
      .element(screen.getByText('조건에 맞는 QA 건이 없습니다'))
      .toBeVisible();
  });

  it('건이 없으면 빈 목록 안내를 보인다', async () => {
    stubList({ items: [] });
    const { screen } = await renderQaList({
      ws: WS,
      projectKey: KEY,
      teamName: TEAM_NAME,
    });
    await expect.element(screen.getByText('QA 건이 없습니다')).toBeVisible();
  });

  it('목록을 받는 동안 로딩을 보인다', async () => {
    stubList({ delayList: true });
    const { screen } = await renderQaList({
      ws: WS,
      projectKey: KEY,
      teamName: TEAM_NAME,
    });
    await expect
      .element(screen.getByLabelText('QA 건을 불러오는 중'))
      .toBeVisible();
  });

  it('목록 오류는 서버 문구를 보인다', async () => {
    stubList({ listStatus: 500, listDetail: '목록을 읽지 못했습니다.' });
    const { screen } = await renderQaList({
      ws: WS,
      projectKey: KEY,
      teamName: TEAM_NAME,
    });
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('목록을 읽지 못했습니다.');
  });

  it('번호와 이름은 상세로 가는 링크다', async () => {
    stubList({
      items: [qaCase(1, '로그인 흐름', 'preparing', HANEUL)],
    });
    const { screen } = await renderQaList({
      ws: WS,
      projectKey: KEY,
      teamName: TEAM_NAME,
    });
    const link = screen.getByRole('link', { name: 'QA-1 로그인 흐름' });
    await expect.element(link).toBeVisible();
    await expect
      .element(link)
      .toHaveAttribute('href', '/w/polaris/p/ATLAS/qa/QA-1');
  });
});
