import { addFrame } from '@/support/canvas.ts';
import { downloadBy, expectFormat, FileMagic } from '@/support/download.ts';
import { expect, test } from '@/support/fixtures.ts';
import {
  addPolicyTable,
  addRequirement,
  moreMenuItem,
  openPlanning,
  PlanningKind,
  sectionBody,
  typePolicyCell,
} from '@/support/planning.ts';

/** Word 파일(zip) 안 본문 파일 이름: 압축하지 않은 목록에 그대로 보인다 */
const DOCX_BODY = 'word/document.xml';

test.describe('AC-PE-35 · AC-PE-03 내보내기 (PRD-14 · CV-33)', () => {
  test('PRD: Word · PDF를 문서명 파일로 내려받는다(문서명이 비면 PRD)', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Prd);
    await sectionBody(page, '1. 개요').click();
    await page.keyboard.type('공고 지원 서비스');
    await addRequirement(page, '공고 지원');

    const unnamed = await downloadBy(
      page,
      await moreMenuItem(page, 'Word로 내보내기'),
    );
    expect(unnamed.name).toBe('PRD.docx');

    await page.getByRole('textbox', { name: '문서명' }).fill('공고 지원');
    const word = await downloadBy(
      page,
      await moreMenuItem(page, 'Word로 내보내기'),
    );
    expect(word.name).toBe('공고 지원.docx');
    expectFormat(word, FileMagic.Docx);
    expect(word.bytes.includes(DOCX_BODY)).toBe(true);

    const pdf = await downloadBy(
      page,
      await moreMenuItem(page, 'PDF로 내보내기'),
    );
    expect(pdf.name).toBe('공고 지원.pdf');
    expectFormat(pdf, FileMagic.Pdf);
  });

  test('다른 기획 문서는 PDF만 있고 종류 이름 파일로 내려받는다', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Policy);
    await addPolicyTable(page, '회원');
    await typePolicyCell(page, '1행 정책명', '비밀번호 규칙');
    await expect(await moreMenuItem(page, 'Word로 내보내기')).toHaveCount(0);
    await page.keyboard.press('Escape');
    const policy = await downloadBy(
      page,
      await moreMenuItem(page, 'PDF로 내보내기'),
    );
    expect(policy.name).toBe('정책 정의표.pdf');
    expectFormat(policy, FileMagic.Pdf);

    for (const [kind, name] of [
      [PlanningKind.Ia, 'IA.pdf'],
      [PlanningKind.Flow, '사용자 흐름.pdf'],
      [PlanningKind.Screens, '화면 설계.pdf'],
    ] as const) {
      await openPlanning(page, project, kind);
      const file = await downloadBy(
        page,
        await moreMenuItem(page, 'PDF로 내보내기'),
      );
      expect(file.name).toBe(name);
      expectFormat(file, FileMagic.Pdf);
    }
  });

  test('디자인 캔버스: 프레임 우클릭 `PNG로 내보내기`는 프레임 이름 PNG를 내려받는다', async ({
    canvas,
  }) => {
    const { box } = await addFrame(canvas);
    const o = await canvas.origin();
    await canvas.page.mouse.click(
      o.x + box.x + box.width / 2,
      o.y + box.y + box.height / 2,
      { button: 'right' },
    );
    const menu = canvas.page.getByRole('menu', { name: '편집 메뉴' });
    const [name] = await canvas.layerNames();
    const png = await downloadBy(
      canvas.page,
      menu.getByRole('menuitem', { name: 'PNG로 내보내기' }),
    );
    expect(png.name).toBe(`${name}.png`);
    expectFormat(png, FileMagic.Png);
  });
});
