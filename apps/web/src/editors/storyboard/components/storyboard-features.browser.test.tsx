import { featuresOf, selectScreenSpec } from '@polaris/doc-model';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { type CanvasFocus, CanvasFocusKind } from '@/editors/design-canvas';
import { StoryboardEditor } from '@/editors/storyboard/components/StoryboardEditor';
import {
  REQUIREMENTS,
  seedFeatures,
  seedStoryboard,
} from '@/editors/storyboard/testing/storyboard-fixture';
import {
  cardNames,
  chooseFilter,
  newDoc,
  openPicker,
} from '@/editors/storyboard/testing/storyboard-screen';
import { renderWithQuery } from '@/shared/testing/render-with-query';
import { useViewport } from '@/shared/testing/viewport';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1280, height: 900 };
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';

function UndoableStoryboard({
  doc,
  onOpenCanvas,
}: {
  doc: Y.Doc;
  onOpenCanvas: (focus: CanvasFocus) => void;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope}>
      <StoryboardEditor
        doc={doc}
        undoOrigin={undoOrigin}
        requirements={REQUIREMENTS}
        onOpenCanvas={onOpenCanvas}
      />
    </div>
  );
}

async function open(doc: Y.Doc) {
  const onOpenCanvas = vi.fn();
  const screen = await renderWithQuery(
    <UndoableStoryboard doc={doc} onOpenCanvas={onOpenCanvas} />,
  );
  return { screen, onOpenCanvas };
}

describe('기능 명세 필터 · 연결 · 칩 (SB-3 · SB-6 · W08 결정 6)', () => {
  useViewport(VIEWPORT);

  it('요소에 단 기능 명세는 따로 보이고, 화면에 단 기능 명세는 칩 · 필터 개수에 들어가며 ⌘Z로 떼어진다', async () => {
    const doc = newDoc();
    const seeded = seedStoryboard(doc);
    const { saveFeature } = seedFeatures(doc, seeded);
    const { screen, onOpenCanvas } = await open(doc);
    const list = screen.getByRole('article', { name: '공고 목록' });
    const listChips = list.getByRole('list', {
      name: '연결된 기능 · 요구사항',
    });
    await expect
      .element(listChips.getByRole('button', { name: '상세 열기' }))
      .toBeVisible();

    const picker = await openPicker(list, '공고 목록');
    const featureSection = picker.getByRole('region', { name: '기능 명세' });
    await expect
      .element(
        featureSection
          .getByRole('list', { name: '요소로 이미 연결됨' })
          .getByText('상세 열기'),
      )
      .toBeVisible();
    const save = featureSection.getByRole('checkbox', { name: '공고 저장' });
    await expect.element(save).not.toBeChecked();
    await save.click();
    await expect.element(save).toBeChecked();
    expect(
      featuresOf(selectScreenSpec(doc), seeded.list).map(({ id }) => id),
    ).toEqual([saveFeature]);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => picker.query()).toBeNull();

    await expect
      .element(listChips.getByRole('button', { name: '공고 저장' }))
      .toBeVisible();
    await chooseFilter(screen.locator, '공고 저장 · 2개 화면');
    await expect
      .poll(() => cardNames(screen.locator))
      .toEqual(['공고 목록', '공고 상세']);
    await chooseFilter(screen.locator, '상세 열기 · 1개 화면');
    await expect.poll(() => cardNames(screen.locator)).toEqual(['공고 목록']);

    await listChips.getByRole('button', { name: '상세 열기' }).click();
    expect(onOpenCanvas).toHaveBeenLastCalledWith({
      kind: CanvasFocusKind.Spec,
      nodeId: seeded.listButton,
    });

    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await expect
      .poll(() => listChips.getByRole('button', { name: '공고 저장' }).query())
      .toBeNull();
    expect(featuresOf(selectScreenSpec(doc), seeded.list)).toEqual([]);
    await chooseFilter(screen.locator, '공고 저장 · 1개 화면');
    await expect.poll(() => cardNames(screen.locator)).toEqual(['공고 상세']);
  });

  it('기능 명세가 없으면 안내하고 "준비 중" 문구는 없다', async () => {
    const doc = newDoc();
    seedStoryboard(doc);
    const { screen } = await open(doc);
    const picker = await openPicker(
      screen.getByRole('article', { name: '공고 상세' }),
      '공고 상세',
    );
    const featureSection = picker.getByRole('region', { name: '기능 명세' });
    await expect
      .element(featureSection.getByText(/기능 명세가 없습니다/))
      .toBeVisible();
    expect(featureSection.getByRole('checkbox').all()).toHaveLength(0);
    expect(picker.element().textContent).not.toContain('준비 중');
  });
});
