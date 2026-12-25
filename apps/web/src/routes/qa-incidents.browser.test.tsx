import {
  QA_INCIDENT_SECTIONS,
  QA_INCIDENT_TEMPLATE,
  type QaIncident,
  type QaIncidentDetail,
  qaIncidentKey,
  type QaIncidentType,
} from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PROJECT_PATH,
  SHELL,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import { catchDownloadNames } from '@/shared/testing/catch-downloads';
import { useViewport } from '@/shared/testing/viewport';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const INCIDENTS_PATH = '/workspaces/polaris/projects/ATLAS/qa-incidents';
const AT = '2026-12-25T00:00:00.000Z';
const AUTHOR = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
};
const CREATED = 201;
const NOT_FOUND = 404;

function incident(
  seq: number,
  type: QaIncidentType,
  title: string,
): QaIncidentDetail {
  const template = QA_INCIDENT_TEMPLATE[type];
  return {
    id: `0193f6b0-0000-7000-8000-0000000000e${seq}`,
    seq,
    key: qaIncidentKey(seq),
    type,
    title,
    createdBy: AUTHOR,
    createdAt: AT,
    updatedAt: AT,
    content: {
      info: { doc_number: qaIncidentKey(seq), grade: 'grade_2' },
      links: [],
      sections: QA_INCIDENT_SECTIONS[type].map(({ key }, index) => ({
        id: `0193f6b0-0000-7000-8000-00000000f${seq}0${index}`,
        key,
        body: [...(template[key] ?? [])],
      })),
    },
  };
}

/** 장애 리포트 서버, 만들면 목록과 조회에 더함 */
function stubIncidents(items: QaIncidentDetail[] = []): ApiCall[] {
  const projects = readProjects(fakeProjects());
  return stubShellApi(SHELL, (call: ApiCall): ApiReply => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === INCIDENTS_PATH && call.method === HttpMethod.Post) {
      const input = call.body as Pick<QaIncident, 'type' | 'title'>;
      const item = incident(items.length + 1, input.type, input.title);
      items.unshift(item);
      return { status: CREATED, body: item };
    }
    if (call.path === INCIDENTS_PATH) {
      return { body: { items } };
    }
    if (call.path.startsWith(`${INCIDENTS_PATH}/by-seq/`)) {
      const found = items.find((item) => call.path.endsWith(`/${item.seq}`));
      return found ? { body: found } : { status: NOT_FOUND };
    }
    return projects(call);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('장애 리포트 화면', () => {
  useViewport({ width: 1280, height: 800 });

  it('사이드바 메뉴로 빈 목록을 연다', async () => {
    stubIncidents();
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    const nav = screen.getByRole('navigation', { name: '영역 목록' });
    await nav.getByRole('link', { name: '장애 리포트' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '장애 리포트' }))
      .toBeVisible();
    await expect
      .element(screen.getByText('장애 리포트가 없습니다'))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/qa/incidents`);
    const labels = [...nav.element().querySelectorAll('a')].map(
      (link) => link.textContent,
    );
    expect(labels.indexOf('장애 리포트')).toBe(
      labels.indexOf('버그 리포트') + 1,
    );
  });

  it('회고 보고서를 고르면 템플릿이 채워진 문서로 이동하고 목록에서 다시 연다', async () => {
    const calls = stubIncidents();
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa/incidents`);
    await screen.getByRole('button', { name: '새 장애 리포트' }).click();
    const dialog = screen.getByRole('dialog', { name: '새 장애 리포트' });
    await expect
      .element(dialog.getByRole('radio', { name: '장애 보고서' }))
      .toBeChecked();

    await dialog.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(dialog.getByText('장애명을 입력해 주세요.'))
      .toBeVisible();
    expect(calls.some((call) => call.method === HttpMethod.Post)).toBe(false);

    await dialog.getByRole('radio', { name: '장애 회고 보고서' }).click();
    await dialog.getByLabelText('장애명').fill('결제 승인 지연');
    await dialog.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(
        screen.getByRole('heading', { name: '[장애 회고] 결제 승인 지연' }),
      )
      .toBeVisible();
    expect(router.state.location.pathname).toBe(
      `${PROJECT_PATH}/qa/incidents/INC-1`,
    );
    expect(calls.find((call) => call.method === HttpMethod.Post)?.body).toEqual(
      { type: 'retrospective', title: '결제 승인 지연' },
    );
    await expect
      .element(
        screen.getByText('YYYY-MM-DD HH:MM / OOO, OOO, OOO (진행자: OOO)'),
      )
      .toHaveClass('text-text-placeholder');
    await expect
      .element(screen.getByRole('heading', { name: /아쉬운 점 \(What/ }))
      .toBeInTheDocument();

    await screen
      .getByRole('navigation', { name: '영역 목록' })
      .getByRole('link', { name: '장애 리포트' })
      .click();
    await screen.getByRole('link', { name: 'INC-1 결제 승인 지연' }).click();
    await expect
      .element(
        screen.getByRole('heading', { name: '[장애 회고] 결제 승인 지연' }),
      )
      .toBeVisible();
  });

  it('장애 보고서는 문서 정보, 체크 칸, 절, 표를 보여 준다', async () => {
    stubIncidents([incident(1, 'report', '로그인 중단')]);
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/incidents/INC-1`);
    await expect
      .element(
        screen.getByRole('heading', { name: '[장애 보고서] 로그인 중단' }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText('[작성] → [팀장] → [본부장/관련 부서]'))
      .toBeVisible();
    expect(screen.getByLabelText('선택함').elements()).toHaveLength(1);
    expect(screen.getByLabelText('선택 안 함').elements()).toHaveLength(9);
    await expect
      .element(screen.getByRole('columnheader', { name: '구분/비고' }))
      .toBeInTheDocument();
    await screen
      .getByRole('navigation', { name: '목차' })
      .getByRole('button', { name: '6. 결정 요청 및 첨부' })
      .click();
    await expect
      .element(screen.getByRole('heading', { name: '6. 결정 요청 및 첨부' }))
      .toBeInViewport();
  });

  it('상단 바에 타입과 작성자가 보이고 Word와 PDF로 내보낸다', async () => {
    const names = catchDownloadNames();
    stubIncidents([incident(1, 'report', '로그인/결제 중단')]);
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/incidents/INC-1`);
    await expect
      .element(
        screen.getByRole('heading', { name: '장애 보고서', exact: true }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText('작성자', { exact: true }))
      .toBeVisible();
    expect(
      screen.getByText('작성자', { exact: true }).element().parentElement
        ?.textContent,
    ).toContain(SHELL.me.name);
    for (const [item, ext] of [
      ['Word로 내보내기', 'docx'],
      ['PDF로 내보내기', 'pdf'],
    ] as const) {
      await screen.getByRole('button', { name: '문서 더보기' }).click();
      const menuItem = screen.getByRole('menuitem', { name: item });
      await expect.element(menuItem).toBeEnabled();
      await menuItem.click();
      await vi.waitFor(
        () => expect(names).toContain(`[장애 보고서] 로그인_결제 중단.${ext}`),
        { timeout: FILE_EXPORT_WAIT_MS },
      );
    }
  });

  it('없는 번호와 잘못된 주소를 안내한다', async () => {
    stubIncidents();
    const missing = await renderAt(`${PROJECT_PATH}/qa/incidents/INC-9`);
    await expect.element(missing.screen.getByText(/볼 수 없/)).toBeVisible();
    await missing.screen.unmount();
    const invalid = await renderAt(`${PROJECT_PATH}/qa/incidents/BUG-1`);
    await expect
      .element(invalid.screen.getByText('INC 번호 형식이 올바르지 않습니다'))
      .toBeVisible();
  });
});
