import { checkQaIncident, seedQaIncident } from '@polaris/doc-model';
import {
  type DevDocTree,
  type QaIncidentContent,
  qaIncidentCollabName,
  type QaIncidentDetail,
} from '@polaris/schema';
import { useEffect } from 'react';
import { expect, inject } from 'vitest';
import { render } from 'vitest-browser-react';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { QaIncidentEditor } from '@/features/qa/components/QaIncidentEditor';
import { savedBug } from '@/features/qa/testing/saved-bug';
import { useCollabDocument } from '@/shared/collab';
import { createQueryClient } from '@/shared/query/query-client';
import { type ApiCall, stubApi } from '@/shared/testing/stub-api';

export const AUTHOR = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
};
const AT = '2026-12-25T00:00:00.000Z';

const PROJECT = {
  id: '0193f6b0-0000-7000-8000-0000000000a1',
  key: 'ATLAS',
  name: 'Atlas',
  agentDirectEdit: false,
  agentPlanningWritePolicy: 'propose_edits',
  createdAt: AT,
};
export const BUG = savedBug('done');
const DRAFT = savedBug('drafting', {
  id: '0193f6b0-0000-7000-8000-0000000000b9',
  seq: 9,
  key: 'BUG-9',
  title: '작성 중인 리포트',
});

export const BRANCH_ID = '0193f6b0-0000-7000-8000-0000000000b1';
const DEV_DOCS: DevDocTree = {
  common: [],
  repositories: [],
  branches: [
    {
      id: BRANCH_ID,
      name: 'feat/login',
      slug: 'feat-login',
      status: 'active',
      repository: null,
      assignees: [],
      createdAt: AT,
      docs: [],
    },
  ],
};

function newItem(): QaIncidentDetail {
  return {
    id: crypto.randomUUID(),
    seq: 1,
    key: 'INC-1',
    type: 'report',
    title: '로그인 중단',
    createdBy: AUTHOR,
    createdAt: AT,
    updatedAt: AT,
    content: {
      info: { doc_number: 'INC-1' },
      links: [],
      bugs: [],
      sections: [],
    },
  };
}

type Doc = ReturnType<typeof useCollabDocument>['doc'];

/** 서버처럼 템플릿을 채우고 지금 내용을 읽는 셋째 연결 */
function Observer({
  item,
  onDoc,
}: {
  item: QaIncidentDetail;
  onDoc: (doc: Doc) => void;
}) {
  const { doc, connection } = useCollabDocument(
    qaIncidentCollabName(item.id),
    inject('collabUrl'),
  );
  useEffect(() => {
    if (connection.synced) {
      seedQaIncident(doc, { type: item.type, info: item.content.info });
      onDoc(doc);
    }
  }, [connection.synced, doc, item, onDoc]);
  return null;
}

/** 편집기가 읽는 서버 응답, 나머지는 빈 목록 */
const REPLIES: readonly [suffix: string, body: unknown][] = [
  [
    '/members',
    {
      items: [
        {
          ...AUTHOR,
          email: 'haneul@example.com',
          avatarUrl: null,
          role: 'member',
        },
      ],
    },
  ],
  ['/dev-docs/tree', DEV_DOCS],
  ['/projects/ATLAS', PROJECT],
  ['/qa-bugs?filter=all', { items: [BUG, DRAFT] }],
];

/** 같은 장애 리포트를 연 두 사람의 편집기 A와 B */
export async function openIncidentEditors(
  type: QaIncidentDetail['type'] = 'report',
) {
  stubApi((call: ApiCall) => ({
    body: REPLIES.find(([suffix]) => call.path.endsWith(suffix))?.[1] ?? {
      items: [],
      nextCursor: null,
    },
  }));
  const item = { ...newItem(), type };
  const seen: { doc?: Doc } = {};
  const peer = (label: string) => (
    <section aria-label={label} className="h-200">
      <QaIncidentEditor
        ws="acme"
        projectKey="ATLAS"
        item={item}
        collabUrl={inject('collabUrl')}
      />
    </section>
  );
  const page = () => (
    <QueryClientProvider client={createQueryClient()}>
      <Observer
        item={item}
        onDoc={(doc) => {
          seen.doc = doc;
        }}
      />
      {peer('A')}
      {peer('B')}
    </QueryClientProvider>
  );
  const router = createRouter({
    routeTree: createRootRoute({ component: page }),
    history: createMemoryHistory(),
  });
  const screen = await render(<RouterProvider router={router as never} />);
  const region = (label: string) =>
    screen.getByRole('region', { name: label, exact: true });
  const editor = (label: string) =>
    region(label).getByRole('textbox', { name: /^1\. .+ 본문$/ });
  await expect.element(editor('A')).toBeVisible();
  await expect.element(editor('B')).toBeVisible();
  /** 서버 저장 검증을 통과한 지금 내용 */
  const content = (): QaIncidentContent => {
    const check = seen.doc && checkQaIncident(seen.doc, item.type);
    if (!check?.ok) {
      throw new Error('저장할 수 없는 내용');
    }
    return check.content;
  };
  return { region, editor, content };
}
