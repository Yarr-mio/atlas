import {
  addAcceptance,
  addFeatureSpec,
  addScreenDescription,
  featuresOf,
  selectScreenDescriptions,
  selectScreenSpec,
  statesOf,
} from '@polaris/doc-model';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { type Locator, page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { CanvasFocusKind } from '@/editors/design-canvas';
import {
  dragBetween,
  pointIn,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import {
  CollabDesignCanvasPage,
  renderCollabDesignCanvas,
} from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { addNode } from '@/editors/design-canvas/testing/add-node';
import {
  choose,
  panelOf,
  pick,
  seedPanelDoc,
} from '@/editors/design-canvas/testing/panel-fixture';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 900 };
const PHOTO = { x: 40, y: 120, width: 200, height: 120 };
const PAN_TIMES = 3;
const PAN_DELTA = 120;
/** 이미지 영역을 끌 자리(이미지 안 비율) */
const DRAG_FROM = 0.1;
const DRAG_TO = 0.6;
/** 테두리 · 서브픽셀로 생기는 반올림 차이(%) */
const DRAG_SLACK = 1;

/** 공고 목록 화면에 화면 디스크립션 · 제목 디스크립션(01) · 사진 디스크립션(02), 공고 목록에 쓰인 기능 "공고 저장" */
function seed(doc: Y.Doc) {
  const base = seedPanelDoc(doc);
  const photo = addNode(doc, {
    type: 'image',
    parent: base.frameA,
    rect: PHOTO,
    name: '공고 사진',
  });
  const text = (title: string) => ({ title, body: '' });
  const screen = addScreenDescription(doc, base.frameA, text('목록 규칙'))!;
  addScreenDescription(doc, base.title, text('제목 규칙'));
  const logo = addScreenDescription(doc, photo, text('회사 로고'))!;
  const save = addFeatureSpec(doc, base.frameA, {
    name: '공고 저장',
    trigger: '저장 버튼 누름',
  })!;
  addAcceptance(doc, save, {
    condition: '로그인',
    action: '저장을 누른다',
    expected: '저장함에 보인다',
  });
  return { ...base, photo, screen, logo, save };
}

async function open() {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded.button);
  return { doc: docs[0]!, seeded, scope };
}

const specOf = (scope: Locator) =>
  panelOf(scope).getByRole('region', { name: '연결 명세' });

async function expandSpec(scope: Locator) {
  const toggle = panelOf(scope).getByRole('button', { name: '연결 명세' });
  await toggle.click();
  await expect.element(toggle).toHaveAttribute('aria-expanded', 'true');
  return specOf(scope);
}

const viewportOf = (scope: Locator) =>
  scope.element().querySelector<HTMLElement>('.react-flow__viewport')!.style
    .transform;

function pan(scope: Locator) {
  const pane = scope.element().querySelector('.react-flow__pane');
  for (let time = 0; time < PAN_TIMES; time += 1) {
    pane?.dispatchEvent(
      new WheelEvent('wheel', {
        deltaX: PAN_DELTA,
        deltaY: PAN_DELTA,
        bubbles: true,
        cancelable: true,
      }),
    );
  }
}

const panelTitle = (scope: Locator, name: string) =>
  panelOf(scope).getByRole('heading', { level: 2, name });

const descriptionOf = (doc: Y.Doc, id: string) =>
  selectScreenDescriptions(doc).find((each) => each.id === id)!;

describe('연결 명세 (10절 SP-1 ~ SP-11)', () => {
  useViewport(VIEWPORT);

  it('절을 펼쳐 화면 상태 · 기능 명세 · 인수 기준을 더한다 (SP-1 · 2 · 3 · 7)', async () => {
    const { doc, seeded, scope } = await open();
    await pick(scope, seeded.button, { x: 10, y: 10 });
    const spec = await expandSpec(scope);

    await spec.getByRole('button', { name: '상태 추가' }).click();
    await spec
      .getByRole('textbox', { name: '화면 상태 1 이름' })
      .fill('누르는 중');
    await choose(spec, '화면 상태 1 종류', '로딩');
    await vi.waitFor(() =>
      expect(statesOf(selectScreenSpec(doc), seeded.button)).toMatchObject([
        { name: '누르는 중', kind: 'loading' },
      ]),
    );

    await spec.getByRole('button', { name: '기능 추가' }).click();
    await expect
      .element(spec.getByRole('textbox', { name: '기능 이름' }))
      .toHaveFocus();
    await spec.getByRole('textbox', { name: '기능 이름' }).fill('저장 취소');
    await spec.getByRole('textbox', { name: '트리거' }).fill('다시 누름');
    await spec.getByRole('button', { name: '기준 추가' }).click();
    await spec
      .getByRole('textbox', { name: '인수 기준 1 조건' })
      .fill('저장한 공고');
    await vi.waitFor(() =>
      expect(featuresOf(selectScreenSpec(doc), seeded.button)).toMatchObject([
        {
          name: '저장 취소',
          trigger: '다시 누름',
          criteria: [{ condition: '저장한 공고' }],
        },
      ]),
    );
  });

  it('설명을 작성하고 기존 설명을 이은 뒤(이미 연결된 설명은 막음), 설계 위치로 돌아간다 (SP-4 · SP-10)', async () => {
    const { doc, seeded, scope } = await open();
    await pick(scope, seeded.button, { x: 10, y: 10 });
    const before = viewportOf(scope);
    const spec = await expandSpec(scope);

    await spec.getByRole('button', { name: '설명 작성' }).click();
    await spec
      .getByRole('textbox', { name: '디스크립션 제목' })
      .fill('저장 안내');
    await spec.getByRole('button', { name: '작성', exact: true }).click();
    await spec.getByRole('button', { name: '기존 설명 연결' }).click();
    await expect
      .element(
        page.getByRole('menuitem', {
          name: '디스크립션 01 · 제목 규칙 · 이미 연결됨',
        }),
      )
      .toBeDisabled();
    await page
      .getByRole('menuitem', { name: '화면 디스크립션 · 목록 규칙' })
      .click();
    await vi.waitFor(() =>
      expect(
        selectScreenDescriptions(doc)
          .filter((each) => each.target === seeded.button)
          .map((each) => each.title),
      ).toEqual(['목록 규칙', '저장 안내']),
    );

    await pick(scope, seeded.title, { x: 10, y: 10 });
    await expect.element(panelTitle(scope, '텍스트')).toBeVisible();
    await expect.element(specOf(scope).getByText('요소 설명')).toBeVisible();
    pan(scope);
    await vi.waitFor(() => expect(viewportOf(scope)).not.toBe(before));
    await specOf(scope)
      .getByRole('button', { name: '설계 위치로 돌아가기' })
      .click();
    await expect.element(panelTitle(scope, '저장 버튼')).toBeVisible();
    await expect
      .element(panelOf(scope).getByRole('button', { name: '연결 명세' }))
      .toHaveAttribute('aria-expanded', 'false');
    await vi.waitFor(() => expect(viewportOf(scope)).toBe(before));
  });

  it('다른 화면의 기능을 `기존 기능 연결`로 재사용하고, 이름을 눌러 펼친 뒤 이전 위치로 접는다 (SP-3 · SP+2 · SP-8)', async () => {
    const { doc, seeded, scope } = await open();
    await pick(scope, seeded.frameB);
    const spec = await expandSpec(scope);
    await spec.getByRole('button', { name: '기존 기능 연결' }).click();
    await page.getByRole('menuitem', { name: '공고 저장' }).click();

    const item = spec.getByRole('listitem', { name: '기능 공고 저장' });
    const name = item.getByRole('button', { name: '공고 저장' });
    await name.click();
    await expect.element(name).toHaveAttribute('aria-expanded', 'true');
    await expect.element(item.getByText('저장 버튼 누름')).toBeVisible();
    await expect.element(item.getByText('1개')).toBeVisible();
    await expect.element(item.getByText('SCR-010 공고 목록')).toBeVisible();
    await expect.element(item.getByText('SCR-020 저장함')).toBeVisible();

    await item.getByRole('button', { name: '기획 의도 편집' }).click();
    await item
      .getByRole('textbox', { name: '해결할 문제' })
      .fill('다시 찾기 어렵다');
    await vi.waitFor(() =>
      expect(selectScreenSpec(doc).features[0]!.problem).toBe(
        '다시 찾기 어렵다',
      ),
    );
    await item.getByRole('button', { name: '이전 위치' }).click();
    await expect.element(name).toHaveAttribute('aria-expanded', 'false');
    await expect.element(name).toHaveFocus();

    await name.click();
    await item.getByRole('button', { name: '연결 해제' }).click();
    await vi.waitFor(() =>
      expect(featuresOf(selectScreenSpec(doc), seeded.frameB)).toEqual([]),
    );
    expect(featuresOf(selectScreenSpec(doc), seeded.frameA)).toHaveLength(1);
  });

  it('이미지 위를 끌거나 %를 적어 설명이 가리킬 영역을 정하고, 다른 요소로 다시 이으면 영역이 지워진다 (SP-5 · SP-4)', async () => {
    const { doc, seeded, scope } = await open();
    await pick(scope, seeded.photo, { x: 10, y: 10 });
    const spec = await expandSpec(scope);
    const item = spec.getByRole('listitem', {
      name: '디스크립션 02 · 회사 로고',
    });
    await item.getByRole('button', { name: '설명 · 연결 편집' }).click();

    const image = item.getByRole('img', { name: '이미지 영역 그리기' });
    await expect.element(image).toBeVisible();
    await dragBetween(
      image,
      pointIn(image.element(), DRAG_FROM, DRAG_FROM),
      pointIn(image.element(), DRAG_TO, DRAG_TO),
    );
    await vi.waitFor(() => {
      const region = descriptionOf(doc, seeded.logo).region;
      expect(region).not.toBeNull();
      const drawn = [region!.left, region!.top, region!.width, region!.height];
      const wanted = [10, 10, 50, 50];
      drawn.forEach((value, index) =>
        expect(Math.abs(value - wanted[index]!)).toBeLessThanOrEqual(
          DRAG_SLACK,
        ),
      );
    });
    await item.getByRole('textbox', { name: '왼쪽' }).fill('5');
    await vi.waitFor(() =>
      expect(descriptionOf(doc, seeded.logo).region?.left).toBe(5),
    );

    await choose(item, '설명 다시 연결', '저장 버튼');
    await vi.waitFor(() =>
      expect(descriptionOf(doc, seeded.logo)).toMatchObject({
        target: seeded.button,
        region: null,
      }),
    );
  });
});

describe('흐름 단계에서 열기 (SP-11)', () => {
  useViewport(VIEWPORT);

  it('연결 명세 열기 요청(CanvasFocus spec)이면 그 노드를 골라 펼치고, 빠르게 바꾸면 마지막 노드를 연다', async () => {
    const documentId = crypto.randomUUID();
    let opened: Y.Doc | null = null;
    const tree = (nodeId: string | null) => (
      <StrictMode>
        <CollabDesignCanvasPage
          label="a"
          documentId={documentId}
          onSynced={(doc) => {
            opened = doc;
          }}
          {...(nodeId ? { focus: { kind: CanvasFocusKind.Spec, nodeId } } : {})}
        />
      </StrictMode>
    );
    const screen = await render(tree(null));
    await expect.poll(() => opened).not.toBeNull();
    const seeded = seed(opened!);
    const scope = screen.getByTestId('a');
    await waitForNode(scope.element(), seeded.button);

    await screen.rerender(tree(seeded.button));
    await expect.element(panelTitle(scope, '저장 버튼')).toBeVisible();
    await expect.element(specOf(scope).getByText('기능 명세')).toBeVisible();

    await screen.rerender(tree(seeded.frameB));
    await screen.rerender(tree(seeded.title));
    await expect.element(panelTitle(scope, '텍스트')).toBeVisible();
    await expect
      .element(panelOf(scope).getByRole('button', { name: '연결 명세' }))
      .toHaveAttribute('aria-expanded', 'true');
    await expect
      .element(
        specOf(scope).getByRole('listitem', {
          name: '디스크립션 01 · 제목 규칙',
        }),
      )
      .toBeVisible();
  });
});
