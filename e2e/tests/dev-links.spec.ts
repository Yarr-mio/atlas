import { AFTER_SAVE } from '@/support/after-save.ts';
import { expect, test } from '@/support/fixtures.ts';
import {
  createDevDoc,
  devDocPath,
  setDevDocStatus,
} from '@/support/dev-docs.ts';
import {
  addLink,
  addRequirement,
  linkPanel,
  openPlanning,
  PlanningKind,
} from '@/support/planning.ts';

const DOC_TITLE = '채팅 설계';
const REQUIREMENT = 'PRD FR-01 · 회원 가입';

/** W12-06(#338)을 실제 서버로: 기획 쪽과 개발 쪽이 같은 연결 하나를 본다 */
test.describe('개발 연결 (CD-3 · CD-6)', () => {
  test('FR에 담당 · 개발 문서를 달면 개발 문서에 그 FR이 보이고, 개발 쪽에서 풀고 이은 것이 열린 PRD에 바로 보인다', async ({
    page,
    request,
    user,
    project,
  }) => {
    const doc = await createDevDoc(request, user.token, project, DOC_TITLE);
    await openPlanning(page, project, PlanningKind.Prd);
    await addRequirement(page, '회원 가입');
    const panel = linkPanel(page);
    const owner = panel.getByRole('group', { name: '개발 담당' });
    const linked = panel.getByRole('list', { name: '연결된 개발 문서' });

    await addLink(panel, DOC_TITLE, new RegExp(DOC_TITLE));
    await expect(linked.getByRole('link', { name: DOC_TITLE })).toBeVisible();

    const devDoc = await page.context().newPage();
    await devDoc.goto(devDocPath(project, doc.id));
    const links = devDoc.getByRole('region', { name: '연결' });
    const requirement = links.getByRole('link', { name: REQUIREMENT });
    await expect(requirement).toBeVisible(AFTER_SAVE);

    await owner.getByRole('button', { name: '개발 담당 변경' }).click();
    await page.getByRole('option', { name: new RegExp(user.name) }).click();
    await expect(owner).toContainText(user.name);

    await links
      .getByRole('button', { name: `${REQUIREMENT} 연결 해제` })
      .click();
    await expect(requirement).toBeHidden();
    await expect(linked).toBeHidden(AFTER_SAVE);

    await links.getByRole('button', { name: '연결 추가' }).click();
    await links
      .getByRole('list', { name: '연결 후보' })
      .getByRole('button', { name: /회원 가입/ })
      .click();
    await expect(requirement).toBeVisible(AFTER_SAVE);
    await expect(linked.getByRole('link', { name: DOC_TITLE })).toBeVisible();

    await page.reload();
    const row = page.getByRole('row', { name: /FR-01/ });
    await row.getByRole('button', { name: '연결', exact: true }).click();
    await expect(owner).toContainText(user.name);
    await expect(linked.getByRole('listitem')).toHaveCount(1);
    await expect(row).not.toContainText(user.name);
  });

  test('이은 개발 문서의 상태가 바뀌면 열린 PRD 패널의 상태가 바로 따라간다 (AC-CD-12)', async ({
    page,
    request,
    user,
    project,
  }) => {
    const docs = await Promise.all(
      ['가입 API', '가입 화면', '가입 메일'].map((title) =>
        createDevDoc(request, user.token, project, title),
      ),
    );
    await openPlanning(page, project, PlanningKind.Prd);
    await addRequirement(page, '회원 가입');
    for (const title of ['가입 API', '가입 화면', '가입 메일']) {
      await addLink(linkPanel(page), title, new RegExp(title));
    }
    const linked = linkPanel(page)
      .getByRole('list', { name: '연결된 개발 문서' })
      .getByRole('listitem');
    const linkedDoc = (title: string) => linked.filter({ hasText: title });
    await expect(linked.getByText('상태 없음', { exact: true })).toHaveCount(3);

    const [api, screen] = docs;
    await setDevDocStatus(request, user.token, project, {
      id: api!.id,
      status: 'todo',
    });
    await setDevDocStatus(request, user.token, project, {
      id: screen!.id,
      status: 'done',
    });
    await expect(
      linkedDoc('가입 API').getByText('할 일', { exact: true }),
    ).toBeVisible();
    await expect(
      linkedDoc('가입 화면').getByText('완료', { exact: true }),
    ).toBeVisible();
    await expect(
      linkedDoc('가입 메일').getByText('상태 없음', { exact: true }),
    ).toBeVisible();
  });
});
