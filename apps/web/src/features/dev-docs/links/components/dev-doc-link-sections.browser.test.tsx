import {
  type DevDocBacklinkList,
  type DevDocExternalLink,
  PullRequestState,
} from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DevDocBacklinks, DevDocLinkSections } from '@/features/dev-docs/links';
import { createQueryClient } from '@/shared/query/query-client';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';

const DOC_ID = '0193a000-0000-7000-8000-000000000201';
const DOC_PATH = `/workspaces/polaris/projects/ATLAS/dev-docs/${DOC_ID}`;
const CREATED = 201;

const BACKLINKS: DevDocBacklinkList = {
  items: [
    {
      devDocId: '0193a000-0000-7000-8000-000000000202',
      title: '출발 계획',
      fileName: '2026-12-22-출발-계획',
      variants: ['human', 'agent'],
    },
  ],
};

function prLink(url: string, otherRepository: boolean): DevDocExternalLink {
  const [, , , owner, name, , number] = url.split('/');
  return {
    id: crypto.randomUUID(),
    kind: 'github_pr',
    url,
    repository: `${owner}/${name}`,
    number: Number(number),
    title: `${owner}/${name}#${number}`,
    otherRepository,
    pullRequest: null,
    createdAt: '2026-12-23T00:00:00.000Z',
  };
}

function stubLinks(links: DevDocExternalLink[] = []) {
  return stubApi((call: ApiCall) => {
    if (call.path === `${DOC_PATH}/backlinks`) {
      return { body: BACKLINKS };
    }
    if (call.path === `${DOC_PATH}/external-links`) {
      if (call.method === HttpMethod.Post) {
        const { url } = call.body as { url: string };
        const link = prLink(url, !url.includes('/org/web/'));
        links.push(link);
        return { status: CREATED, body: link };
      }
      return { body: { items: links } };
    }
    return { status: 404, body: {} };
  });
}

function renderSections() {
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <>
          <DevDocLinkSections
            ws="polaris"
            projectKey="ATLAS"
            devDocId={DOC_ID}
          />
          <DevDocBacklinks ws="polaris" projectKey="ATLAS" devDocId={DOC_ID} />
        </>
      ),
    }),
    history: createMemoryHistory(),
  });
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('백링크 · PR · 이슈(D01 오른쪽 패널)', () => {
  it('백링크는 문서 하나에 두 버전을 표시하고, PR URL을 붙이면 다른 레포를 경고한다', async () => {
    const calls = stubLinks();
    const screen = await renderSections();
    const backlinks = screen.getByRole('list', { name: '백링크' });
    await expect
      .element(backlinks.getByRole('link', { name: '2026-12-22-출발-계획' }))
      .toBeVisible();
    await expect.element(backlinks.getByText('사람용')).toBeVisible();
    await expect.element(backlinks.getByText('AI용')).toBeVisible();

    const input = screen.getByRole('textbox', { name: 'PR · 이슈 URL 붙이기' });
    await input.fill('not a url');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByText('GitHub PR · 이슈 주소', { exact: false }))
      .toBeVisible();

    await input.fill('https://github.com/org/api/pull/7');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('link', { name: 'org/api#7' }))
      .toBeVisible();
    await expect.element(screen.getByText('다른 레포')).toBeVisible();
    expect(
      calls
        .filter((call) => call.method === HttpMethod.Post)
        .map((c) => c.body),
    ).toEqual([{ url: 'https://github.com/org/api/pull/7' }]);
  });

  it('GitHub App으로 이은 레포의 PR은 제목과 지금 상태를 보인다', async () => {
    const states = {
      open: '열림',
      draft: '초안',
      merged: '머지됨',
      closed: '닫힘',
    } as const;
    stubLinks(
      PullRequestState.options.map((state, index) => ({
        ...prLink(`https://github.com/org/web/pull/${index + 1}`, false),
        pullRequest: { state, title: `${states[state]} 제목` },
      })),
    );
    const screen = await renderSections();
    for (const [index, state] of PullRequestState.options.entries()) {
      const name = `org/web#${index + 1} ${states[state]} 제목`;
      const row = screen.getByRole('listitem').filter({ hasText: name });
      await expect.element(row.getByRole('link', { name })).toBeVisible();
      await expect
        .element(row.getByText(states[state], { exact: true }))
        .toBeVisible();
    }
  });
});
