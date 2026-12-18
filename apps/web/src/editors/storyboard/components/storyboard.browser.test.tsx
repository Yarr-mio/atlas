import {
  ensureSchemaVersion,
  selectLinks,
  selectScreenNodes,
} from '@polaris/doc-model';
import { LinkKind } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { page, type Locator } from 'vitest/browser';
import * as Y from 'yjs';
import { CanvasFocusKind } from '@/editors/design-canvas';
import { StoryboardEditor } from '@/editors/storyboard/components/StoryboardEditor';
import type { RequirementSource } from '@/editors/storyboard/lib/storyboard-types';
import {
  FR_REOPEN,
  FR_SAVE,
  PRD_DOCUMENT,
  REQUIREMENTS,
  seedStoryboard,
} from '@/editors/storyboard/testing/storyboard-fixture';
import { renderWithQuery } from '@/shared/testing/render-with-query';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 900 };

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

async function open(
  doc: Y.Doc,
  requirements: RequirementSource | null = REQUIREMENTS,
) {
  const onOpenCanvas = vi.fn();
  const screen = await renderWithQuery(
    <StoryboardEditor
      doc={doc}
      undoOrigin={{}}
      requirements={requirements}
      onOpenCanvas={onOpenCanvas}
    />,
  );
  return { screen, onOpenCanvas };
}

const cardsOf = (screen: Locator) =>
  screen.getByRole('list', { name: '화면 카드' }).getByRole('article');

const cardNames = (screen: Locator) =>
  cardsOf(screen)
    .elements()
    .map((card) => card.getAttribute('aria-label'));

const filterOf = (screen: Locator) =>
  screen.getByRole('combobox', { name: '기능 · 요구사항' });

async function chooseFilter(screen: Locator, option: string) {
  await filterOf(screen).click();
  await page.getByRole('option', { name: option }).click();
}

describe('스토리보드 카드 (SB-1 · SB-3 · AC-PE-06 · 06b)', () => {
  useViewport(VIEWPORT);

  it('최상위 프레임마다 레이어 순서로 카드 한 장. 메모 · 안쪽 프레임은 카드가 아니고, 디스크립션은 화면 것이 먼저다', async () => {
    const doc = newDoc();
    seedStoryboard(doc);
    const { screen } = await open(doc);

    await expect.element(cardsOf(screen.locator).first()).toBeVisible();
    expect(cardNames(screen.locator)).toEqual(['공고 목록', '공고 상세']);
    const list = screen.getByRole('article', { name: '공고 목록' });
    await expect
      .element(list.getByRole('heading', { name: 'AL-01 공고 목록' }))
      .toBeVisible();
    await expect.element(list.getByText('알림톡 / 공고 홈')).toBeVisible();
    const items = list
      .getByRole('region', { name: '디스크립션' })
      .getByRole('listitem')
      .elements()
      .map((item) => item.textContent);
    expect(items).toEqual([
      '공고 홈 첫 화면',
      '01목록에서 상세 열기공고를 연다',
    ]);
    await expect
      .element(
        list.getByRole('button', {
          name: 'AL-01 공고 목록 · 번호 핀 01',
          exact: true,
        }),
      )
      .toBeVisible();
    await expect
      .element(list.getByText('담당 없음 · 개발 문서 없음'))
      .toBeVisible();
  });

  it('PRD 요구사항으로 거르면 이어진 카드만 남는다(요소를 거친 연결 포함). 개수가 보인다', async () => {
    const doc = newDoc();
    seedStoryboard(doc);
    const { screen } = await open(doc);
    await expect
      .element(filterOf(screen.locator))
      .toHaveTextContent('전체 화면 · 2개');

    await chooseFilter(screen.locator, 'FR-01 · 공고 저장 · 1개 화면');
    await expect.poll(() => cardNames(screen.locator)).toEqual(['공고 상세']);

    await chooseFilter(screen.locator, 'FR-02 · 상세 다시 열기 · 1개 화면');
    await expect.poll(() => cardNames(screen.locator)).toEqual(['공고 목록']);

    await chooseFilter(screen.locator, '전체 화면 · 2개');
    await expect
      .poll(() => cardNames(screen.locator))
      .toEqual(['공고 목록', '공고 상세']);
  });
});

describe('카드에서 디자인 캔버스로 (SB-4 · SB-5 · SB-9)', () => {
  useViewport(VIEWPORT);

  it('↗ · 디스크립션 번호 · 와이어프레임 핀 · `＋ 디스크립션 추가`가 캔버스에서 할 일을 넘긴다', async () => {
    const doc = newDoc();
    const seeded = seedStoryboard(doc);
    const { screen, onOpenCanvas } = await open(doc);
    const detail = screen.getByRole('article', { name: '공고 상세' });

    await detail
      .getByRole('button', { name: '디자인 캔버스에서 열기' })
      .click();
    expect(onOpenCanvas).toHaveBeenLastCalledWith({
      kind: CanvasFocusKind.Screen,
      frameId: seeded.detail,
    });

    await detail
      .getByRole('button', { name: '디스크립션 01 캔버스에서 보기' })
      .click();
    const pin = {
      kind: CanvasFocusKind.Pin,
      frameId: seeded.detail,
      descriptionId: seeded.save,
    };
    expect(onOpenCanvas).toHaveBeenLastCalledWith(pin);

    onOpenCanvas.mockClear();
    await detail
      .getByRole('button', {
        name: 'AL-02 공고 상세 · 번호 핀 01',
        exact: true,
      })
      .click();
    expect(onOpenCanvas).toHaveBeenLastCalledWith(pin);

    await detail.getByRole('button', { name: '디스크립션 추가' }).click();
    expect(onOpenCanvas).toHaveBeenLastCalledWith({
      kind: CanvasFocusKind.Describe,
      frameId: seeded.detail,
    });
  });
});

describe('화면 추가 창 · 빈 상태 (SB-7 · SB-8)', () => {
  useViewport(VIEWPORT);

  it('빈 스토리보드는 카드 없이 가운데 `화면 추가`, 필터는 꺼져 있다. 창에서 이름이 비면 버튼이 꺼지고, 만들면 그 크기의 프레임 · 카드가 생긴다', async () => {
    const doc = newDoc();
    const { screen, onOpenCanvas } = await open(doc);
    await expect
      .element(screen.getByRole('heading', { name: '아직 화면이 없습니다' }))
      .toBeVisible();
    await expect.element(filterOf(screen.locator)).toBeDisabled();
    await expect
      .element(filterOf(screen.locator))
      .toHaveTextContent('전체 화면 · 0개');

    await screen.getByRole('button', { name: '화면 추가' }).last().click();
    const dialog = screen.getByRole('dialog', { name: '화면 추가' });
    await expect.element(dialog).toBeVisible();
    const submit = dialog.getByRole('button', { name: '화면 추가' });
    await expect.element(submit).toBeDisabled();
    await expect
      .element(dialog.getByRole('combobox', { name: '프레임 크기' }))
      .toHaveTextContent('모바일 · 390 × 844');

    await dialog
      .getByRole('textbox', { name: '화면 이름 *' })
      .fill('공고 상세');
    await dialog.getByRole('textbox', { name: '화면 ID (선택)' }).fill('AL-02');
    await dialog
      .getByRole('textbox', { name: '화면 경로 (선택)' })
      .fill('알림톡 / 공고 상세');
    await submit.click();

    await expect.poll(() => dialog.query()).toBeNull();
    await expect
      .element(screen.getByRole('article', { name: '공고 상세' }))
      .toBeVisible();
    expect(selectScreenNodes(doc)).toMatchObject([
      {
        type: 'frame',
        parent: null,
        name: '공고 상세',
        screenId: 'AL-02',
        screenPath: '알림톡 / 공고 상세',
        width: 390,
        height: 844,
      },
    ]);
    await expect.element(filterOf(screen.locator)).toBeEnabled();
    expect(onOpenCanvas).not.toHaveBeenCalled();
  });

  it('고른 크기로 기존 화면 오른쪽 빈 자리에 만들고, `취소`는 아무것도 만들지 않는다', async () => {
    const doc = newDoc();
    seedStoryboard(doc);
    const { screen } = await open(doc);
    const before = selectScreenNodes(doc).length;

    await screen.getByRole('button', { name: '화면 추가' }).click();
    const dialog = screen.getByRole('dialog', { name: '화면 추가' });
    await dialog
      .getByRole('textbox', { name: '화면 이름 *' })
      .fill('취소할 화면');
    await dialog.getByRole('button', { name: '취소' }).click();
    await expect.poll(() => dialog.query()).toBeNull();
    expect(selectScreenNodes(doc)).toHaveLength(before);

    await screen.getByRole('button', { name: '화면 추가' }).click();
    await dialog.getByRole('textbox', { name: '화면 이름 *' }).fill('설정');
    await dialog.getByRole('combobox', { name: '프레임 크기' }).click();
    await page.getByRole('option', { name: '데스크톱 · 1440 × 900' }).click();
    await dialog.getByRole('button', { name: '화면 추가' }).click();

    await expect
      .poll(() => cardNames(screen.locator))
      .toEqual(['공고 목록', '공고 상세', '설정']);
    const added = selectScreenNodes(doc).at(-1);
    expect(added).toMatchObject({
      name: '설정',
      width: 1440,
      height: 900,
      y: 0,
    });
    expect(added!.x).toBeGreaterThan(500 + 390);
  });
});

describe('기능 연결 (SB-6)', () => {
  useViewport(VIEWPORT);

  async function openPicker(card: Locator, name: string) {
    await card.getByRole('button', { name: '기능 연결' }).click();
    const picker = page.getByRole('dialog', { name: `${name} 기능 연결` });
    await expect.element(picker).toBeVisible();
    return picker;
  }

  it('PRD 요구사항을 체크하면 칩이 생기고 풀면 사라진다. 요소를 거쳐 이어진 것은 따로 보인다', async () => {
    const doc = newDoc();
    const seeded = seedStoryboard(doc);
    const { screen } = await open(doc);
    const list = screen.getByRole('article', { name: '공고 목록' });
    const chips = list.getByRole('list', { name: '연결된 기능 · 요구사항' });
    await expect
      .element(chips.getByText('FR-02 · 상세 다시 열기'))
      .toBeVisible();

    const picker = await openPicker(list, '공고 목록');
    await expect
      .element(
        picker
          .getByRole('list', { name: '요소로 이미 연결됨' })
          .getByText('FR-02 · 상세 다시 열기'),
      )
      .toBeVisible();
    const save = picker.getByRole('checkbox', { name: 'FR-01 · 공고 저장' });
    await expect.element(save).not.toBeChecked();
    await save.click();
    await expect.element(save).toBeChecked();
    await expect.element(chips.getByText('FR-01 · 공고 저장')).toBeVisible();
    expect(
      selectLinks(doc).filter((link) => link.source === seeded.list),
    ).toMatchObject([
      {
        kind: LinkKind.enum.trace,
        targetDocument: PRD_DOCUMENT,
        targetItem: FR_SAVE.id,
      },
    ]);

    await save.click();
    await expect.element(save).not.toBeChecked();
    expect(chips.element().textContent).not.toContain('FR-01');
    expect(selectLinks(doc).map((link) => link.targetItem)).toEqual([
      FR_SAVE.id,
      FR_REOPEN.id,
    ]);
  });

  it('PRD에 요구사항이 없으면 안내한다', async () => {
    const doc = newDoc();
    seedStoryboard(doc);
    const { screen } = await open(doc, {
      documentId: PRD_DOCUMENT,
      requirements: [],
    });
    const picker = await openPicker(
      screen.getByRole('article', { name: '공고 상세' }),
      '공고 상세',
    );
    await expect
      .element(picker.getByText(/PRD에 요구사항이 없습니다/))
      .toBeVisible();
    expect(picker.getByRole('checkbox').all()).toHaveLength(0);
  });
});
