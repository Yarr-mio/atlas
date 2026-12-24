import { AFTER_SAVE } from '@/support/after-save.ts';
import type { Locator, Page } from '@playwright/test';
import {
  addEndpoint,
  addLine,
  addSchema,
  apiItem,
  openApiTab,
} from '@/support/api-spec.ts';
import { openCommonDoc } from '@/support/common-docs.ts';
import { importDbml, relateColumns } from '@/support/erd.ts';
import { expect, test } from '@/support/fixtures.ts';
import {
  addLink,
  addRequirement,
  linkPanel,
  openPlanning,
  PlanningKind,
} from '@/support/planning.ts';

const SCHEMA = 'SavedPosting';
const LIST = 'GET /saves';
const SAVE = 'POST /saves';
const REMOVE = 'DELETE /saves/{id}';
const API_CHANGED = 'API가 바뀜';
const REQUIREMENT = '공고 저장';
const PLANNING_CHIP = `PRD FR-01 · ${REQUIREMENT}`;
const LINKED_ONCE = 'FR · 화면 1곳에서 연결';

const REFERENCED = 'member';
const FOREIGN = 'saved_posting';
const TABLE_CHANGED = '테이블이 바뀜';
const DBML = `Table ${REFERENCED} {
  id uuid [pk]
}
Table ${FOREIGN} {
  id uuid [pk]
  member_id uuid [not null]
}
`;

const contracts = (page: Page) =>
  linkPanel(page).getByRole('list', { name: '연결된 API · 테이블' });

/** 이은 엔드포인트 · 테이블 한 줄 */
const contract = (page: Page, name: string) =>
  contracts(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name, exact: true }) });

const requirement = (page: Page) => page.getByRole('row', { name: /FR-01/ });

const rowBadges = (page: Page) =>
  requirement(page).getByRole('list', { name: '바뀐 API · 테이블' });

/** API 명세 상세 · 테이블 속성에서 본, 이은 기획 항목 */
const planningSource = (scope: Locator) =>
  scope
    .getByRole('region', { name: '기획 연결' })
    .getByRole('link', { name: PLANNING_CHIP });

const tablePanel = (page: Page) =>
  page.getByRole('complementary', { name: '테이블 속성' });

const linkContract = (page: Page, name: string) =>
  addLink(linkPanel(page), name, new RegExp(name));

/** 칩의 `확인함`을 누르면 그 배지가 사라진다 */
async function acknowledge(page: Page, name: string, badge: string) {
  const row = contract(page, name);
  await row.getByRole('button', { name: `${name} 바뀜 확인함` }).click();
  await expect(row.getByText(badge)).toBeHidden(AFTER_SAVE);
}

/** W12-02(#343)를 실제 서버로: 기획자는 PRD, 개발자는 공통 문서를 연 채로 주고받는다 */
test.describe('API · 테이블 연결과 "바뀜" 배지 (CD-8 · CD-9)', () => {
  test('응답 스키마의 필드가 바뀌면 이은 FR에 배지가 뜨고, 칩은 그 엔드포인트를 연다. 설명만 바꾸면 뜨지 않는다 (AC-CD-19)', async ({
    page,
    project,
    teammate,
  }) => {
    test.slow();
    const dev = teammate.page;

    await test.step('개발자가 공용 스키마와 그것으로 응답하는 엔드포인트를 만든다', async () => {
      await openCommonDoc(dev, project, 'API 명세');
      await openApiTab(dev, '공용 스키마');
      await addLine(await addSchema(dev, SCHEMA), '필드 추가', 'id');
      await openApiTab(dev, '엔드포인트');
      await addEndpoint(dev, 'GET', '/saves');
      const save = await addEndpoint(dev, 'POST', '/saves');
      await addLine(save, '응답 추가', '201');
      await save.getByRole('button', { name: '201 응답 본문 고르기' }).click();
      await dev
        .getByRole('dialog', { name: '201 응답 본문' })
        .getByRole('button', { name: SCHEMA })
        .click();
      await expect(
        save.getByRole('button', { name: SCHEMA, exact: true }),
      ).toBeVisible();
      await addEndpoint(dev, 'DELETE', '/saves/{id}');
    });

    await test.step('기획자가 요구사항에 두 엔드포인트를 잇는다. 마지막에 만든 것부터 이어 앞의 것이 모두 저장된 뒤다', async () => {
      await openPlanning(page, project, PlanningKind.Prd);
      await addRequirement(page, REQUIREMENT);
      await linkContract(page, REMOVE);
      await linkContract(page, SAVE);
      await expect(contracts(page).getByRole('link')).toHaveText([
        REMOVE,
        SAVE,
      ]);
      await expect(contracts(page).getByText(API_CHANGED)).toHaveCount(0);
    });

    await test.step('개발자가 열어 둔 API 명세에 이은 요구사항 칩과 개수가 뜬다', async () => {
      await expect(planningSource(apiItem(dev, REMOVE))).toBeVisible(
        AFTER_SAVE,
      );
      await expect(
        dev.getByRole('region', { name: '연결' }).getByText(LINKED_ONCE),
      ).toBeVisible();
    });

    await test.step('스키마에 필드를 더하면 열린 PRD의 칩과 FR 행에 배지가 뜬다', async () => {
      await openApiTab(dev, '공용 스키마');
      await addLine(apiItem(dev, SCHEMA), '필드 추가', 'memo');
      await expect(contract(page, SAVE).getByText(API_CHANGED)).toBeVisible(
        AFTER_SAVE,
      );
      await expect(rowBadges(page).getByText(API_CHANGED)).toBeVisible();
      await expect(contract(page, REMOVE).getByText(API_CHANGED)).toBeHidden();
    });

    await test.step('칩을 누르면 API 명세에서 그 엔드포인트가 골라져 열린다', async () => {
      await contract(page, SAVE).getByRole('link', { name: SAVE }).click();
      await expect(apiItem(page, SAVE)).toBeVisible();
      await expect(apiItem(page, LIST)).toBeHidden();
      await expect(
        page
          .getByRole('navigation', { name: '엔드포인트 목록' })
          .locator('[aria-current=true]'),
      ).toHaveText('POST/saves');
    });

    await test.step('뒤로 한 번에 보던 요구사항의 연결 패널로 돌아오고, 새로고침해도 그대로다', async () => {
      await page.goBack();
      await expect(contract(page, SAVE)).toBeVisible();
      await expect(requirement(page)).toBeInViewport();
      await page.reload();
      await expect(contract(page, SAVE)).toBeVisible();
    });

    await test.step('거기서 바로 `확인함`을 누르면 배지가 사라진다', async () => {
      await acknowledge(page, SAVE, API_CHANGED);
      await expect(rowBadges(page)).toBeHidden();
    });

    await test.step('설명을 바꾼 뒤 다른 엔드포인트를 고치면 배지는 고친 쪽에만 뜬다', async () => {
      await apiItem(dev, SCHEMA)
        .getByRole('textbox', { name: 'memo 설명' })
        .fill('200자 이하 메모');
      await openApiTab(dev, '엔드포인트');
      await addLine(apiItem(dev, REMOVE), '매개변수 추가', 'dryRun');
      await expect(contract(page, REMOVE).getByText(API_CHANGED)).toBeVisible(
        AFTER_SAVE,
      );
      await expect(contract(page, SAVE).getByText(API_CHANGED)).toBeHidden();
    });

    await test.step('API 명세에서 요구사항 칩을 누르면 그 요구사항이 열리고, 뒤로 오면 보던 엔드포인트다', async () => {
      await planningSource(apiItem(dev, REMOVE)).click();
      await expect(contract(dev, REMOVE)).toBeVisible();
      await dev.goBack();
      await expect(planningSource(apiItem(dev, REMOVE))).toBeVisible();
    });
  });

  test('외래키를 만들고 고치면 외래키가 있는 테이블에만 배지가 뜨고, 칩은 그 테이블을 연다', async ({
    page,
    project,
    teammate,
  }) => {
    test.slow();
    const dev = teammate.page;

    await test.step('개발자가 두 테이블을 가져오고 기획자가 둘 다 잇는다', async () => {
      await openCommonDoc(dev, project, 'ERD');
      await importDbml(dev, DBML);
      await openPlanning(page, project, PlanningKind.Prd);
      await addRequirement(page, REQUIREMENT);
      await linkContract(page, REFERENCED);
      await linkContract(page, FOREIGN);
      await expect(contracts(page).getByRole('link')).toHaveText([
        REFERENCED,
        FOREIGN,
      ]);
      await expect(contracts(page).getByText(TABLE_CHANGED)).toHaveCount(0);
    });

    const onlyForeignChanged = async () => {
      await expect(
        contract(page, FOREIGN).getByText(TABLE_CHANGED),
      ).toBeVisible(AFTER_SAVE);
      await expect(
        contract(page, REFERENCED).getByText(TABLE_CHANGED),
      ).toBeHidden();
    };
    await test.step('외래키를 만들면 외래키가 있는 테이블에만 배지가 뜬다', async () => {
      await relateColumns(dev, `${REFERENCED}.id`, `${FOREIGN}.member_id`);
      await onlyForeignChanged();
      await acknowledge(page, FOREIGN, TABLE_CHANGED);
    });

    await test.step('외래키의 on_delete를 바꿔도 같다', async () => {
      await dev
        .getByRole('complementary', { name: '관계선 속성' })
        .getByRole('combobox', { name: /on_delete/ })
        .click();
      await dev.getByRole('option', { name: 'CASCADE' }).click();
      await onlyForeignChanged();
    });

    await test.step('칩을 누르면 ERD에서 그 테이블이 골라져 열린다', async () => {
      await contract(page, FOREIGN)
        .getByRole('link', { name: FOREIGN })
        .click();
      await expect(
        tablePanel(page).getByRole('textbox', { name: '테이블 이름' }),
      ).toHaveValue(FOREIGN);
    });

    await test.step('테이블 속성의 요구사항 칩을 누르면 그 요구사항으로 돌아간다', async () => {
      await expect(tablePanel(page).getByText(LINKED_ONCE)).toBeVisible();
      await planningSource(tablePanel(page)).click();
      await expect(contract(page, FOREIGN)).toBeVisible();
    });
  });
});
