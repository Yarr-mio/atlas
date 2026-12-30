import { PrdNodeType } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  clickEnd,
  clickUnder,
  fieldsIn,
  flat,
  MEMBERS,
  openIncident,
  seededIncident,
  textIn,
} from '@/editors/incident/testing/incident-page';
import { nextUndoStep } from '@/shared/testing/undo-step';

const N = PrdNodeType.enum;
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
const TEXT_ITEMS = [
  '제목 1',
  '제목 2',
  '제목 3',
  '제목 4',
  '글머리 목록',
  '번호 목록',
  '인용',
  '코드 블록',
  '표',
  '이미지',
  '구분선',
  '굵게',
  '기울임',
  '취소선',
  '인라인 코드',
];
const FIELD_ITEMS = ['Status', 'Select', 'Person', 'Date', 'URL'];
const SYMPTOM = '장애 증상';

afterEach(() => {
  vi.restoreAllMocks();
});

type Opened = Awaited<ReturnType<typeof openIncident>>;

/** `장애 증상` 아래 빈 문단에 커서를 둠 */
function clickSymptom({ editor }: Opened): Promise<void> {
  return clickUnder(editor('summary'), SYMPTOM);
}

const menuOf = ({ screen }: Opened) =>
  screen.getByRole('listbox', { name: '블록 메뉴' });

describe('장애 리포트 / 메뉴', () => {
  it('텍스트를 뺀 PRD 항목과 칸 종류를 묶음 이름과 구분선으로 나눈다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/');
    const menu = menuOf(opened);
    await expect.element(menu).toBeVisible();
    expect(
      menu
        .getByRole('option')
        .elements()
        .map((option) => option.textContent),
    ).toEqual([...TEXT_ITEMS, ...FIELD_ITEMS]);
    await expect.element(menu.getByText('칸 종류')).toBeInTheDocument();
    expect(menu.getByRole('separator').elements()).toHaveLength(1);
  });

  it('한글과 영어로 찾고, 맞는 항목이 없는 경로 글에서는 메뉴를 닫는다', async () => {
    const opened = await openIncident();
    const menu = menuOf(opened);
    await clickSymptom(opened);
    await userEvent.keyboard('경로 /담당');
    await expect
      .element(menu.getByRole('option', { name: 'Person' }))
      .toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Backspace}{Backspace}sel');
    await expect
      .element(menu.getByRole('option', { name: 'Select' }))
      .toBeVisible();
    expect(menu.getByRole('option').elements()).toHaveLength(1);
    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}var/log');
    await expect.element(menu).not.toBeInTheDocument();
    expect(textIn(opened.body('summary'))).toContain('경로 /var/log');
  });

  it('다른 절을 누르면 메뉴가 닫히고 돌아와도 다시 열리지 않는다', async () => {
    const opened = await openIncident();
    const menu = menuOf(opened);
    await clickSymptom(opened);
    await userEvent.keyboard('/');
    await expect.element(menu).toBeVisible();
    await clickUnder(opened.editor('action'), '근본 조치 / 검증');
    await expect.element(menu).not.toBeInTheDocument();
    await clickSymptom(opened);
    await expect.element(menu).not.toBeInTheDocument();
  });

  it('글이 있는 줄에서 표를 넣어도 앞의 글이 남는다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('결제 실패 /표{Enter}첫 칸');
    await expect
      .poll(() => flat(opened.body('summary')).map((node) => node.type))
      .toContain(N.table);
    const text = textIn(opened.body('summary'));
    expect(text).toContain('결제 실패');
    expect(text).toContain('첫 칸');
    expect(text).not.toContain('/표');
  });

  it('굵게를 고르면 이어서 치는 글자가 굵어진다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/굵게{Enter}중요');
    await expect
      .poll(() => flat(opened.body('summary')))
      .toContainEqual({ type: 'text', text: '중요', marks: { strong: {} } });
  });
});

describe('장애 리포트 / 메뉴 항목 적용', () => {
  it.each([
    ['제목 1', { type: N.heading, attrs: { level: 1 } }],
    ['제목 4', { type: N.heading, attrs: { level: 4 } }],
    ['글머리 목록', { type: N.bullet_list }],
    ['번호 목록', { type: N.ordered_list }],
    ['인용', { type: N.blockquote }],
    ['코드 블록', { type: N.code_block }],
    ['표', { type: N.table }],
    ['구분선', { type: N.horizontal_rule }],
  ])('본문 문단에서 %s', async (label, expected) => {
    const opened = await openIncident(
      seededIncident('retrospective'),
      'retrospective',
    );
    await opened.editor('cause').click({ position: { x: 5, y: 8 } });
    await userEvent.keyboard(`/${label}{Enter}`);
    await expect.poll(() => opened.body('cause')[0]).toMatchObject(expected);
    expect(textIn(opened.body('cause'))).toContain('현상');
  });

  it('표 칸 안에서도 칸 종류를 넣는다', async () => {
    const opened = await openIncident();
    await clickEnd(opened.editor('prevention').getByText('단기'));
    await userEvent.keyboard(' /date{Enter}{Escape}');
    await expect
      .poll(() => fieldsIn(opened.body('prevention')))
      .toEqual([{ kind: 'date', value: '' }]);
  });
});

describe('장애 리포트 칸', () => {
  it('Status는 할 일로 들어가고 바로 열린 창에서 고르면 이어서 쓸 수 있다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/status{Enter}');
    const panel = opened.screen.getByRole('dialog', { name: '상태 칸 편집' });
    await expect.element(panel).toBeVisible();
    await expect
      .element(panel.getByRole('option', { name: '할 일' }))
      .toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect.element(panel).not.toBeInTheDocument();
    await userEvent.keyboard(' 확인');
    await expect
      .poll(() => fieldsIn(opened.body('summary')))
      .toEqual([{ kind: 'status', value: 'in_progress' }]);
    expect(textIn(opened.body('summary'))).toContain(' 확인');
    await expect
      .element(opened.screen.getByRole('button', { name: '상태 칸 진행 중' }))
      .toBeVisible();
  });

  it('Select는 보기를 고르거나 직접 입력하고, 누르면 다시 고친다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/select{Enter}');
    const panel = opened.screen.getByRole('dialog', { name: '선택 칸 편집' });
    await panel.getByRole('option', { name: 'Edge' }).click();
    await expect
      .poll(() => fieldsIn(opened.body('summary')))
      .toEqual([{ kind: 'select', value: 'edge' }]);

    await opened.screen.getByRole('button', { name: '선택 칸 Edge' }).click();
    await panel.getByRole('textbox', { name: '직접 입력' }).fill('긴급 배포');
    await panel.getByRole('button', { name: '적용' }).click();
    await expect
      .poll(() => fieldsIn(opened.body('summary')))
      .toEqual([{ kind: 'select', value: '긴급 배포' }]);
  });

  it('Person은 팀원을 찾아 고르고 이름을 함께 남긴다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/person{Enter}');
    const panel = opened.screen.getByRole('dialog', { name: '사람 칸 편집' });
    await userEvent.keyboard('민');
    await expect
      .poll(() => panel.getByRole('option').elements())
      .toHaveLength(1);
    await panel.getByRole('option', { name: '민석' }).click();
    await expect
      .poll(() => fieldsIn(opened.body('summary')))
      .toEqual([{ kind: 'person', value: MEMBERS[1]?.userId, label: '민석' }]);
  });

  it('Date와 URL을 쓰고, 열 수 없는 주소는 링크로 만들지 않는다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/date{Enter}');
    await opened.screen
      .getByRole('dialog', { name: '날짜 칸 편집' })
      .getByLabelText('날짜', { exact: true })
      .fill('2026-12-25');
    await userEvent.keyboard('{Enter} /url{Enter}');
    const panel = opened.screen.getByRole('dialog', { name: 'URL 칸 편집' });
    await userEvent.keyboard('javascript:alert(1){Enter}');
    await expect.element(panel).not.toBeInTheDocument();
    await expect
      .poll(() => fieldsIn(opened.body('summary')))
      .toEqual([
        { kind: 'date', value: '2026-12-25' },
        { kind: 'url', value: 'javascript:alert(1)' },
      ]);
    const chip = opened.screen.getByRole('button', { name: /^URL 칸/ });
    await chip.click();
    await expect.element(panel).toBeVisible();
    expect(panel.getByRole('link').elements()).toHaveLength(0);

    await panel.getByRole('textbox', { name: '주소' }).fill('example.com/a');
    await userEvent.keyboard('{Enter}');
    await chip.click();
    await expect
      .element(panel.getByRole('link', { name: '새 창에서 열기' }))
      .toHaveAttribute('href', 'https://example.com/a');
  });

  it('Esc와 바깥 누르기로 닫고, 칸 삭제와 실행 취소가 된다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/date{Enter}');
    const panel = opened.screen.getByRole('dialog', { name: '날짜 칸 편집' });
    await expect.element(panel).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(panel).not.toBeInTheDocument();

    const chip = opened.screen.getByRole('button', { name: /^날짜 칸/ });
    await chip.click();
    await expect.element(panel).toBeVisible();
    await clickUnder(opened.editor('action'), '근본 조치 / 검증');
    await expect.element(panel).not.toBeInTheDocument();

    await chip.click();
    await nextUndoStep();
    await panel.getByRole('button', { name: '칸 삭제' }).click();
    await expect.poll(() => fieldsIn(opened.body('summary'))).toEqual([]);
    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await expect.poll(() => fieldsIn(opened.body('summary'))).toHaveLength(1);
  });

  it('방향키로 칸을 지나가면 창이 열리지 않고 Enter를 누르면 열린다', async () => {
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/date{Enter}{Escape}{ArrowLeft}');
    const panel = opened.screen.getByRole('dialog', { name: '날짜 칸 편집' });
    await expect.element(panel).not.toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    await expect.element(panel).toBeVisible();
    expect(fieldsIn(opened.body('summary'))).toHaveLength(1);
  });

  it('글머리 목록을 빠져나온 뒤 지우기 키로 앞 항목에 돌아가 이어 쓴다', async () => {
    const { editor, body } = await openIncident();
    await clickUnder(editor('summary'), '장애 증상');
    await userEvent.keyboard('- 이이이{Enter}{Enter}');
    await userEvent.keyboard('{Backspace}');
    await userEvent.keyboard('끝');
    const lists = () =>
      body('summary').filter(({ type }) => type === N.bullet_list);
    await expect.poll(() => textIn(lists())).toBe('이이이끝');
    expect(lists()).toHaveLength(1);
  });
});

describe('장애 리포트 본문 링크', () => {
  const NEW_TAB = ['_blank', 'noopener,noreferrer'];

  it('본문에 쓴 웹 주소를 누르면 새 탭으로 열고 저장 내용은 글 그대로다', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('로그 https://a.dev/x 확인');
    const link = opened.screen.getByRole('link', { name: 'https://a.dev/x' });
    await link.click();
    expect(open.mock.calls).toEqual([['https://a.dev/x', ...NEW_TAB]]);
    expect(textIn(opened.body('summary'))).toContain(
      '로그 https://a.dev/x 확인',
    );
  });

  it('URL 칸의 주소는 새 탭으로 열고 이름표를 누르면 고친다', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const opened = await openIncident();
    await clickSymptom(opened);
    await userEvent.keyboard('/url{Enter}example.com/a{Enter}');
    const panel = opened.screen.getByRole('dialog', { name: 'URL 칸 편집' });
    await expect.element(panel).not.toBeInTheDocument();
    await opened.screen.getByRole('link', { name: 'example.com/a' }).click();
    expect(open.mock.calls).toEqual([['https://example.com/a', ...NEW_TAB]]);
    await expect.element(panel).not.toBeInTheDocument();

    await opened.screen.getByRole('button', { name: /^URL 칸/ }).click();
    await expect
      .element(panel.getByRole('textbox', { name: '주소' }))
      .toHaveValue('example.com/a');
  });
});
