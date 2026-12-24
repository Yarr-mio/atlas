import {
  type DevDocHistory,
  SSE_EVENT_NAME,
  type SseEntity,
} from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeBranch,
  fakeCommonDocs,
  fakeDoc,
  type FakeDevDocs,
  replyDevDocs,
} from '@/shared/testing/fake-dev-docs';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { replyShell } from '@/shared/testing/fake-shell';
import { type ApiCall, stubApi } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const DOCS_PATH = '/w/polaris/p/ATLAS/docs';
const HISTORY_SUFFIX = '/history';
const EXPORT_PART = '/export?';
const POST_METHOD = 'POST';
const ME = { userId: crypto.randomUUID(), name: '민석', via: null };

/** 앱 틀이 연 SSE. 테스트가 저장 알림을 흘려보낸다 */
const sources: EventSource[] = [];

function store(): FakeDevDocs {
  return {
    repositories: [],
    common: [],
    branches: [
      fakeBranch('feat/history', {
        docs: [fakeDoc('plan', '2026-12-22-이력-계획', { hasAgent: true })],
      }),
    ],
  };
}

function stubHistory(
  devDocs: FakeDevDocs,
  history: { current: DevDocHistory },
) {
  const projects = readProjects(fakeProjects());
  return stubApi((call: ApiCall) => {
    if (call.path.endsWith('/revert') && call.method === POST_METHOD) {
      const targetId = call.path.split('/').at(-2);
      const revertedAt = new Date().toISOString();
      history.current = {
        items: history.current.items.map((item) =>
          item.id === targetId
            ? { ...item, revertible: false, revertedAt }
            : item,
        ),
      };
      return {
        body: {
          changeId: targetId,
          documentId: crypto.randomUUID(),
          revertedAt,
          newChangeId: crypto.randomUUID(),
          rev: 'rev-reverted',
        },
      };
    }
    if (call.path.endsWith(HISTORY_SUFFIX)) {
      return { body: history.current };
    }
    if (call.path.includes(EXPORT_PART)) {
      return {
        body: { fileName: '2026-12-22-이력-계획.md', markdown: '---\n---\n' },
      };
    }
    return (
      replyShell(OWNER_SHELL, call) ??
      replyDevDocs(devDocs, call) ??
      projects(call)
    );
  });
}

async function emit(entity: SseEntity) {
  await expect
    .poll(() => sources.some((item) => item.url.includes('/polaris/events')))
    .toBe(true);
  const source = sources.findLast((item) =>
    item.url.includes('/polaris/events'),
  );
  const event = {
    entity,
    op: 'updated',
    id: crypto.randomUUID(),
    workspaceId: crypto.randomUUID(),
    at: new Date().toISOString(),
  };
  source?.dispatchEvent(
    new MessageEvent(SSE_EVENT_NAME, { data: JSON.stringify(event) }),
  );
}

beforeEach(() => {
  sources.length = 0;
  const Base = globalThis.EventSource;
  vi.stubGlobal(
    'EventSource',
    class extends Base {
      constructor(...args: ConstructorParameters<typeof EventSource>) {
        super(...args);
        sources.push(this);
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('개발 문서 오른쪽 패널 이력 탭(D02)', () => {
  useViewport({ width: 1280, height: 800 });

  it('편집이 저장되면 이력 탭에 오늘 → 저장 묶음 → 바뀐 절이 보인다', async () => {
    const devDocs = store();
    const history = { current: { items: [] } as DevDocHistory };
    stubHistory(devDocs, history);
    const doc = devDocs.branches[0]?.docs[0];
    const { screen } = await renderAt(`${DOCS_PATH}/${doc?.id ?? ''}`);

    await screen.getByRole('tab', { name: '이력' }).click();
    const panel = screen.getByRole('tabpanel', { name: '이력' });
    await expect
      .element(panel.getByText('아직 저장된 변경이 없습니다.'))
      .toBeVisible();

    history.current = {
      items: [
        {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          variant: 'human',
          actors: [ME],
          items: [],
          sections: [
            { title: '의도', kind: 'updated' },
            { title: '결정', kind: 'added' },
          ],
          revertible: false,
          revertedAt: null,
        },
        {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          variant: 'agent',
          actors: [ME],
          items: [],
          sections: [{ title: '컨텍스트', kind: 'deleted' }],
          revertible: false,
          revertedAt: null,
        },
      ],
    };
    await emit('dev_doc_history');

    const today = panel.getByRole('region', { name: '오늘' });
    await expect.element(today).toBeVisible();
    const saves = today.getByRole('listitem', { name: /^저장 / });
    await expect.poll(() => saves.all().length).toBe(2);
    const first = saves.nth(0);
    await expect.element(first.getByText('민석')).toBeVisible();
    await expect.element(first.getByText('의도')).toBeVisible();
    await expect.element(first.getByText('변경')).toBeVisible();
    await expect.element(first.getByText('추가')).toBeVisible();
    const second = saves.nth(1);
    await expect.element(second.getByText('AI용')).toBeVisible();
    await expect.element(second.getByText('삭제')).toBeVisible();
  });

  it('고정 문서는 바뀐 항목의 이름과 바뀐 칸이 보인다(CM-6)', async () => {
    const devDocs = { ...store(), common: fakeCommonDocs() };
    stubHistory(devDocs, {
      current: {
        items: [
          {
            id: crypto.randomUUID(),
            at: new Date().toISOString(),
            variant: 'structured',
            actors: [ME],
            items: [
              {
                itemKey: crypto.randomUUID(),
                kind: 'updated',
                label: 'POST /saves',
                code: null,
                fields: ['path', 'responses'],
              },
            ],
            sections: [{ title: '배포 절차', kind: 'added' }],
            revertible: false,
            revertedAt: null,
          },
        ],
      },
    });
    const doc = devDocs.common[0];
    const { screen } = await renderAt(`${DOCS_PATH}/${doc?.id ?? ''}`);

    await screen.getByRole('tab', { name: '이력' }).click();
    const save = screen
      .getByRole('tabpanel', { name: '이력' })
      .getByRole('listitem', { name: /^저장 / });
    await expect.element(save.getByText('POST /saves')).toBeVisible();
    await expect.element(save.getByText('경로 · 응답')).toBeVisible();
    await expect.element(save.getByText('배포 절차')).toBeVisible();
    await expect.element(save.getByText('설명', { exact: true })).toBeVisible();
  });

  it('속성 탭이 먼저 열리고, 패널을 접었다 다시 연다', async () => {
    const devDocs = store();
    stubHistory(devDocs, { current: { items: [] } });
    const doc = devDocs.branches[0]?.docs[0];
    const { screen } = await renderAt(`${DOCS_PATH}/${doc?.id ?? ''}`);

    await expect
      .element(screen.getByRole('tab', { name: '속성' }))
      .toHaveAttribute('aria-selected', 'true');
    await screen.getByRole('button', { name: '패널 접기' }).click();
    await expect
      .element(screen.getByRole('tablist', { name: '문서 패널' }))
      .not.toBeInTheDocument();
    await screen.getByRole('button', { name: '패널 열기' }).click();
    await expect
      .element(screen.getByRole('tabpanel', { name: '속성' }))
      .toBeVisible();
  });

  it('에이전트 변경 카드에 되돌리기 버튼이 보이고 클릭 시 되돌림 배지로 바뀐다', async () => {
    const devDocs = store();
    const changeId = crypto.randomUUID();
    const history: { current: DevDocHistory } = {
      current: {
        items: [
          {
            id: changeId,
            at: new Date().toISOString(),
            variant: 'human',
            actors: [{ ...ME, via: 'Claude Code' }],
            items: [],
            sections: [{ title: '의도', kind: 'updated' }],
            revertible: true,
            revertedAt: null,
          },
        ],
      },
    };
    const calls = stubHistory(devDocs, history);
    const doc = devDocs.branches[0]?.docs[0];
    const { screen } = await renderAt(`${DOCS_PATH}/${doc?.id ?? ''}`);

    await screen.getByRole('tab', { name: '이력' }).click();
    const panel = screen.getByRole('tabpanel', { name: '이력' });
    await expect.element(panel.getByText('Claude Code')).toBeVisible();
    await panel.getByRole('button', { name: '되돌리기' }).click();

    await expect
      .poll(() =>
        calls.some(
          (call) =>
            call.method === POST_METHOD &&
            call.path.endsWith(`/history/${changeId}/revert`),
        ),
      )
      .toBe(true);
    await expect
      .element(panel.getByText('되돌림', { exact: true }))
      .toBeVisible();
  });
});

describe('Markdown 내보내기(D-11)', () => {
  useViewport({ width: 1280, height: 800 });

  it('고른 본문을 서버에서 받아 .md로 내려받는다', async () => {
    const devDocs = store();
    const calls = stubHistory(devDocs, { current: { items: [] } });
    const created = vi.spyOn(URL, 'createObjectURL');
    const doc = devDocs.branches[0]?.docs[0];
    const { screen } = await renderAt(`${DOCS_PATH}/${doc?.id ?? ''}`);

    await screen.getByRole('button', { name: '문서 메뉴' }).click();
    await screen.getByRole('menuitem', { name: 'AI용 .md 내려받기' }).click();
    await vi.waitFor(() =>
      expect(
        calls.some((call) => call.path.endsWith(`${EXPORT_PART}variant=agent`)),
      ).toBe(true),
    );
    await vi.waitFor(() => expect(created).toHaveBeenCalled());
  });
});
