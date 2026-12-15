import { describe, expect, it } from 'vitest';
import {
  renderEditor,
  seededDoc,
  useDesktopViewport,
} from '@/editors/flow/testing/flow-editor-fixture';
import { WEB_FONTS } from '@/shared/fonts';
import { fontFacesOf, isFontLoaded } from '@/shared/fonts/testing/font-faces';

const STEP_NAME = '공고 목록';
const PICKED = WEB_FONTS.jua.family;

describe('흐름 단계 글꼴 (FL+3 · W05 브리핑 결정 9)', () => {
  useDesktopViewport();

  it('단계에 글꼴을 고르면 그 글꼴만 받아 단계 이름에 반영한다', async () => {
    const { doc } = seededDoc();
    const { screen } = await renderEditor(doc, { panel: true });
    for (const { family } of Object.values(WEB_FONTS)) {
      expect(fontFacesOf(family)).toHaveLength(0);
    }

    await screen.getByRole('group', { name: '시작 단계' }).click();
    await screen.getByRole('textbox', { name: '단계 이름' }).fill(STEP_NAME);
    await screen.getByText('디자인 속성').click();
    await screen.getByRole('combobox', { name: '글꼴' }).click();
    await screen.getByRole('option', { name: '배민 주아' }).click();

    const text = screen
      .getByRole('group', { name: `${STEP_NAME} 단계` })
      .getByText(STEP_NAME, { exact: true });
    await expect
      .poll(() => getComputedStyle(text.element()).fontFamily)
      .toContain(PICKED);
    await expect.poll(() => isFontLoaded(PICKED)).toBe(true);
    for (const { family } of Object.values(WEB_FONTS)) {
      if (family !== PICKED) {
        expect(fontFacesOf(family)).toHaveLength(0);
      }
    }
  });
});
