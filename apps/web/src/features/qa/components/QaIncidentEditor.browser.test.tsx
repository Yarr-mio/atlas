import { checkQaIncident, seedQaIncident } from '@polaris/doc-model';
import {
  type DevDocTree,
  QA_INCIDENT_FIELD_NODE,
  type QaIncidentContent,
  qaIncidentCollabName,
  type QaIncidentDetail,
} from '@polaris/schema';
import { useEffect } from 'react';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QueryClientProvider } from '@tanstack/react-query';
import { clickUnder } from '@/editors/incident/testing/incident-page';
import { QaIncidentEditor } from '@/features/qa/components/QaIncidentEditor';
import { useCollabDocument } from '@/shared/collab';
import { createQueryClient } from '@/shared/query/query-client';
import { type ApiCall, stubApi } from '@/shared/testing/stub-api';

const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
const AUTHOR = {
  userId: '0193f6b0-0000-7000-8000-000000000001',
  name: '하늘',
};
const AT = '2026-12-25T00:00:00.000Z';
const SYSTEM = '대상 시스템·서비스';

const BRANCH_ID = '0193f6b0-0000-7000-8000-0000000000b1';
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

afterEach(() => {
  vi.restoreAllMocks();
});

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
    content: { info: { doc_number: 'INC-1' }, links: [], sections: [] },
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

async function openTwo(type: QaIncidentDetail['type'] = 'report') {
  stubApi((call: ApiCall) =>
    call.path.endsWith('/members')
      ? {
          body: {
            items: [
              {
                ...AUTHOR,
                email: 'haneul@example.com',
                avatarUrl: null,
                role: 'member',
              },
            ],
          },
        }
      : call.path.endsWith('/dev-docs/tree')
        ? { body: DEV_DOCS }
        : { body: { items: [], nextCursor: null } },
  );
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
  const screen = await render(
    <QueryClientProvider client={createQueryClient()}>
      <Observer
        item={item}
        onDoc={(doc) => {
          seen.doc = doc;
        }}
      />
      {peer('A')}
      {peer('B')}
    </QueryClientProvider>,
  );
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

describe('장애 리포트 함께 편집', () => {
  it('두 사람이 같은 절에 쓴 글과 칸이 모두 남는다', async () => {
    const { region, editor, content } = await openTwo();
    await clickUnder(editor('A'), '장애 증상');
    await userEvent.keyboard('로그인 실패 /person{Enter}');
    await region('A').getByRole('option', { name: '하늘' }).click();
    await clickUnder(editor('B'), '영향 범위');
    await userEvent.keyboard('전체 사용자');

    const summary = () => JSON.stringify(content().sections[0]?.body);
    await expect.poll(summary).toContain('로그인 실패');
    await expect.poll(summary).toContain('전체 사용자');
    await expect.poll(summary).toContain(QA_INCIDENT_FIELD_NODE);
    await expect
      .element(
        region('B').getByRole('button', { name: '사람 칸 하늘', exact: true }),
      )
      .toBeVisible();
    await expect
      .element(region('A').getByRole('button', { name: /^함께 보는 팀원/ }))
      .toBeVisible();
  });

  it('칸 바로 뒤에 커서를 둔 채 팀원이 앞줄에 써도 이어서 쓴 글이 제자리에 들어간다', async () => {
    const { editor, content } = await openTwo();
    await clickUnder(editor('A'), '장애 증상');
    await userEvent.keyboard('/date{Enter}{Escape}');
    await clickUnder(editor('B'), '한 줄 요약');
    await userEvent.keyboard('팀원 글');
    await expect
      .poll(() => editor('A').element().textContent)
      .toContain('팀원 글');
    // 누르지 않고 포커스만 돌려 편집기가 기억한 커서 자리를 씀
    (editor('A').element() as HTMLElement).focus();
    await userEvent.keyboard(' 이후');
    await expect
      .poll(() => JSON.stringify(content().sections[0]?.body))
      .toMatch(/"qa_field".{0,80}" 이후"/);
  });

  it('내가 칸을 고치는 동안 팀원이 써도 입력 창이 그대로 있다', async () => {
    const { region, editor } = await openTwo();
    await clickUnder(editor('A'), '장애 증상');
    await userEvent.keyboard('/url{Enter}https://a.dev');
    await region('B').getByRole('textbox', { name: SYSTEM }).fill('결제 서버');
    await expect
      .element(region('A').getByRole('textbox', { name: SYSTEM }))
      .toHaveValue('결제 서버');
    await expect
      .element(region('A').getByRole('textbox', { name: '주소' }))
      .toHaveValue('https://a.dev');
  });

  it('목차는 두 열이고 다른 요소가 남지 않는다', async () => {
    const { region } = await openTwo();
    const toc = region('A').getByRole('navigation', { name: '목차' });
    await expect.poll(() => toc.getByRole('button').elements()).toHaveLength(6);
    expect(toc.getByRole('list').elements()).toHaveLength(2);
  });

  it('체크박스와 문서 정보가 상대 화면과 저장본에 반영된다', async () => {
    const { region, content } = await openTwo();
    const box = (label: string, name: string) =>
      region(label).getByRole('checkbox', { name });
    await box('A', '1등급(전체 중단)').click();
    await box('A', '3등급(일부 기능)').click();
    await box('B', '고객 문의').click();
    await box('A', '모니터링 알람').click();
    await region('B').getByRole('textbox', { name: SYSTEM }).fill('결제');

    await expect
      .poll(() => content().info)
      .toMatchObject({
        doc_number: 'INC-1',
        grade: 'grade_3',
        channel: 'monitoring,customer',
        system: '결제',
      });
    await expect.element(box('B', '3등급(일부 기능)')).toBeChecked();
    await expect.element(box('B', '1등급(전체 중단)')).not.toBeChecked();
    await expect.element(box('A', '고객 문의')).toBeChecked();
  });

  it('실행 취소는 내 변경만 되돌린다', async () => {
    const { region, editor, content } = await openTwo();
    await region('B').getByRole('textbox', { name: SYSTEM }).fill('결제');
    await expect
      .element(region('A').getByRole('textbox', { name: SYSTEM }))
      .toHaveValue('결제');
    await clickUnder(editor('A'), '장애 증상');
    await userEvent.keyboard('지연');
    const summary = () => JSON.stringify(content().sections[0]?.body);
    await expect.poll(summary).toContain('지연');
    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await expect.poll(summary).not.toContain('지연');
    expect(content().info.system).toBe('결제');
  });

  it('발생과 복구 시각은 숫자만 쳐도 형식이 맞고 총 시간이 붙는다', async () => {
    const { region, content } = await openTwo();
    const period = region('A').getByRole('textbox', {
      name: '발생 ~ 복구 시각',
    });
    await period.click();
    await userEvent.keyboard('2026122514001430');
    await expect
      .element(period)
      .toHaveValue('2026-12-25 14:00 ~ 14:30 (총 30분)');
    await userEvent.keyboard('{Backspace}5');
    await expect
      .poll(() => content().info.period)
      .toBe('2026-12-25 14:00 ~ 14:35 (총 35분)');
  });

  it('회고 일시 뒤에 참석자를 멘션하고 브랜치를 연결한다', async () => {
    const { region, content } = await openTwo('retrospective');
    const held = region('A').getByRole('textbox', {
      name: '회고 일시 / 참석자',
    });
    await held.click();
    await userEvent.keyboard('202612251400@하');
    await region('A').getByRole('option', { name: /하늘/ }).click();
    await expect.element(held).toHaveValue('2026-12-25 14:00 / @하늘 ');
    await expect
      .poll(() => content().info.held_on)
      .toBe(`2026-12-25 14:00 / @[하늘](mention:${AUTHOR.userId}) `);
    await expect
      .element(region('B').getByRole('textbox', { name: '회고 일시 / 참석자' }))
      .toHaveValue('2026-12-25 14:00 / @하늘 ');

    await region('A').getByRole('button', { name: '연결 추가' }).click();
    await region('A')
      .getByRole('button', { name: /feat\/login/ })
      .click();
    await expect
      .poll(() => content().links)
      .toEqual([
        {
          link: { kind: 'branch', devBranchId: BRANCH_ID },
          label: 'feat/login',
        },
      ]);
    await expect
      .element(region('B').getByLabelText('feat/login', { exact: true }))
      .toBeVisible();
  });
});
