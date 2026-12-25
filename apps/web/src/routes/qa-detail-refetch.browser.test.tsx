import { HocuspocusProvider } from '@hocuspocus/provider';
import { defaultQaTcContent, qaTcDocFromContent } from '@polaris/doc-model';
import {
  QA_INCIDENT_SECTIONS,
  type QaCase,
  QaCaseStatus,
  type QaIncidentDetail,
  qaTcCollabName,
} from '@polaris/schema';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { bugDetail } from '@/routes/testing/qa-bug-stub';
import {
  LIST_PATH,
  MEMBERS_PATH,
  PROJECT_PATH,
  qaCase,
  SHELL,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { API_BASE, HttpStatus } from '@/shared/api-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

const PROJECT_API = '/workspaces/polaris/projects/ATLAS';
const BUGS_PATH = `${PROJECT_API}/qa-bugs`;
const CASE_READ = `${LIST_PATH}/by-seq/3`;
const INCIDENT_READ = `${PROJECT_API}/qa-incidents/by-seq/1`;
const CASE_PAGE = `${PROJECT_PATH}/qa/QA-3`;
const INCIDENT_PAGE = `${PROJECT_PATH}/qa/incidents/INC-1`;
const SERVER_ERROR = 500;
const CREATED = 201;
const TYPED = '작성 중인 내용';
const READ_FAILED = '조회 실패';
const NOT_VIEWABLE = '이 문서를 볼 수 없습니다';

function workbook(item: QaCase) {
  return {
    qaCaseId: item.id,
    version: 1,
    content: defaultQaTcContent(),
    collabName: qaTcCollabName(item.id),
    createdBy: null,
    createdAt: item.createdAt,
    updatedBy: item.createdBy,
    updatedAt: item.updatedAt,
    updatedActorKind: 'user',
    updatedViaGrantId: null,
  };
}

function incident(): QaIncidentDetail {
  const { createdBy, createdAt, updatedAt } = qaCase(1, '');
  return {
    id: crypto.randomUUID(),
    seq: 1,
    key: 'INC-1',
    type: 'report',
    title: '로그인 중단',
    createdBy,
    createdAt,
    updatedAt,
    content: {
      info: { doc_number: 'INC-1' },
      links: [],
      bugs: [],
      sections: QA_INCIDENT_SECTIONS.report.map(({ key }) => ({
        id: crypto.randomUUID(),
        key,
        body: [],
      })),
    },
  };
}

/** QA 건과 장애 리포트 서버, fail에 준 주소의 조회는 status로 실패 */
function stubDetails(extra: Partial<QaCase> = {}) {
  const projects = readProjects(fakeProjects());
  const item = qaCase(3, '회원가입 흐름', {
    id: crypto.randomUUID(),
    ...extra,
  });
  const fixed: Record<string, unknown> = {
    [TEAM_PATH]: TEAM,
    [MEMBERS_PATH]: { items: [] },
    [LIST_PATH]: { items: [] },
    [CASE_READ]: item,
    [`${LIST_PATH}/${item.id}/tc-workbook`]: workbook(item),
    [INCIDENT_READ]: incident(),
    [`${PROJECT_API}/qa-bugs?filter=all`]: { items: [] },
    [`${PROJECT_API}/dev-docs/tree`]: {
      common: [],
      repositories: [],
      branches: [],
    },
  };
  let failing: readonly string[] = [];
  let status = SERVER_ERROR;
  const calls = stubShellApi(SHELL, (call: ApiCall): ApiReply => {
    if (call.method === HttpMethod.Get && failing.includes(call.path)) {
      return { status, body: { detail: READ_FAILED } };
    }
    if (call.method === HttpMethod.Post && call.path === BUGS_PATH) {
      return { status: CREATED, body: bugDetail() };
    }
    if (call.path.endsWith('/completion/return')) {
      return { body: { ...item, status: QaCaseStatus.enum.second_test } };
    }
    if (call.path.startsWith(`${BUGS_PATH}?qaCaseId`)) {
      return { body: { items: [] } };
    }
    return call.path in fixed ? { body: fixed[call.path] } : projects(call);
  });
  const fail = (paths: readonly string[], as = SERVER_ERROR) => {
    failing = paths;
    status = as;
  };
  /** 다른 창에 갔다 와서 주소마다 다시 읽기, 두 번째 조회는 첫 실패가 반영된 뒤에만 나감 */
  const rereadFails = async (paths: readonly string[]) => {
    const reads = () =>
      paths.map((path) => calls.filter((call) => call.path === path).length);
    const before = reads();
    fail(paths);
    await expect
      .poll(() => {
        returnToWindow();
        return reads().every((count, index) => count > before[index]! + 1);
      })
      .toBe(true);
  };
  return { calls, item, fail, rereadFails };
}

function returnToWindow() {
  window.dispatchEvent(new Event('visibilitychange'));
}

/** 앱의 협업 주소만 테스트 협업 서버로 연결 */
function connectCollab() {
  const Real = globalThis.WebSocket;
  vi.stubGlobal(
    'WebSocket',
    new Proxy(Real, {
      construct(target, args: ConstructorParameters<typeof WebSocket>) {
        const [url, ...rest] = args;
        const { pathname } = new URL(url, window.location.href);
        return new target(
          pathname.startsWith(API_BASE) ? inject('collabUrl') : url,
          ...rest,
        );
      },
    }),
  );
}

/** 협업 서버에 기본 TC 시트를 올림 */
function seedSheet(qaCaseId: string): HocuspocusProvider {
  return new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: qaTcDocFromContent(defaultQaTcContent()),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('QA 건 상세를 다시 읽다 실패', () => {
  useViewport({ width: 1280, height: 800 });

  it.each([
    ['상세', [CASE_READ]],
    ['프로젝트', [PROJECT_API]],
  ])(
    '%s 조회가 실패해도 버그 리포트 입력이 남고 저장된다',
    async (_name, paths) => {
      const { calls, fail, rereadFails, item } = stubDetails();
      const { screen } = await renderAt(`${CASE_PAGE}?tab=bugs`);
      await screen.getByRole('button', { name: '새 리포트' }).click();
      const dialog = screen.getByRole('dialog', { name: '버그 리포트' });
      const title = dialog.getByLabelText('제목');
      await title.fill(TYPED);

      await rereadFails(paths);
      await expect.element(title).toHaveValue(TYPED);

      fail([]);
      await dialog.getByRole('button', { name: '임시 저장' }).click();
      await expect.element(dialog).not.toBeInTheDocument();
      const saved = calls.find(({ method }) => method === HttpMethod.Post);
      expect(saved?.path).toBe(BUGS_PATH);
      expect(saved?.body).toMatchObject({ title: TYPED, qaCaseId: item.id });
    },
  );

  it('되돌리기 창에 쓴 이유가 남고 보내진다', async () => {
    const { calls, fail, rereadFails } = stubDetails({
      status: QaCaseStatus.enum.awaiting_confirmation,
    });
    const { screen } = await renderAt(`${CASE_PAGE}?tab=bugs`);
    await screen.getByRole('button', { name: '되돌리기' }).click();
    const dialog = screen.getByRole('dialog', { name: '되돌리기' });
    const reason = dialog.getByRole('textbox');
    await reason.fill(TYPED);

    await rereadFails([CASE_READ]);
    await expect.element(reason).toHaveValue(TYPED);

    fail([]);
    await dialog.getByRole('button', { name: '되돌리기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    const sent = calls.find(({ path }) => path.endsWith('/completion/return'));
    expect(sent?.body).toMatchObject({ memo: TYPED });
  });

  it('TC까지 다시 읽지 못해도 시트와 쓰던 셀이 그대로 있다', async () => {
    connectCollab();
    const { item, rereadFails } = stubDetails();
    const server = seedSheet(item.id);
    const { screen } = await renderAt(CASE_PAGE);
    const cell = screen.getByRole('textbox', { name: '1행 테스트 항목' });
    await cell.fill(TYPED);
    const opened = cell.element();

    await rereadFails([CASE_READ, `${LIST_PATH}/${item.id}/tc-workbook`]);
    await expect.element(cell).toHaveValue(TYPED);
    expect(cell.element()).toBe(opened);
    await expect.element(cell).toHaveFocus();
    server.destroy();
  });

  it('읽은 적이 없으면 오류를, 없는 QA 건이면 안내를 보인다', async () => {
    const { fail } = stubDetails();
    fail([CASE_READ]);
    const { screen } = await renderAt(CASE_PAGE);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(READ_FAILED);
    fail([CASE_READ], HttpStatus.NotFound);
    returnToWindow();
    await expect
      .element(screen.getByText('QA 건을 찾을 수 없습니다'))
      .toBeVisible();
  });
});

describe('장애 리포트 상세를 다시 읽다 실패', () => {
  useViewport({ width: 1280, height: 800 });

  it.each([
    ['상세', [INCIDENT_READ]],
    ['프로젝트', [PROJECT_API]],
  ])('%s 조회가 실패해도 편집기와 커서가 그대로 있다', async (_name, paths) => {
    connectCollab();
    const { rereadFails } = stubDetails();
    const { screen } = await renderAt(INCIDENT_PAGE);
    const system = screen.getByRole('textbox', {
      name: '대상 시스템·서비스',
    });
    await system.fill(TYPED);
    const opened = system.element();

    await rereadFails(paths);
    await expect.element(system).toHaveValue(TYPED);
    expect(system.element()).toBe(opened);
    await expect.element(system).toHaveFocus();
  });

  it('읽은 적이 없으면 오류를, 없는 리포트면 안내 화면을 보인다', async () => {
    const { fail } = stubDetails();
    fail([INCIDENT_READ]);
    const { screen } = await renderAt(INCIDENT_PAGE);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(READ_FAILED);
    fail([INCIDENT_READ], HttpStatus.NotFound);
    returnToWindow();
    await expect
      .element(screen.getByRole('heading', { name: NOT_VIEWABLE }))
      .toBeVisible();
  });
});
