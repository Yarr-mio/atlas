import { seedPrd } from '@polaris/doc-model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import '@/ui/fonts.css';
import { EXPORT_FAILED_MESSAGE } from '@/features/planning-document/hooks/use-document-export';
import {
  renderPlanningPage,
  stubApiOnly,
} from '@/features/planning-document/testing/planning-page-harness';
import { catchDownloadNames } from '@/shared/testing/catch-downloads';
import { shortenExportLimit, stickFonts } from '@/shared/testing/stuck-fonts';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const BODY_FONT_FILES = '*noto-sans-kr*.woff*';
const MORE = '문서 더보기';

async function exportPdf() {
  await page.getByRole('button', { name: MORE }).click();
  const item = page.getByRole('menuitem', { name: 'PDF로 내보내기' });
  await expect.element(item).toBeEnabled();
  await item.click();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PRD PDF 글꼴', () => {
  it('글꼴 요청이 응답하지 않으면 알리고, 망이 돌아온 뒤 다시 누르면 내보낸다', async () => {
    stubApiOnly(() => ({}));
    const fonts = await stickFonts(BODY_FONT_FILES);
    const restoreLimit = shortenExportLimit();
    const names = catchDownloadNames();
    try {
      const { screen } = await renderPlanningPage('prd', (doc) =>
        seedPrd(doc, { docName: '공고 지원' }),
      );
      await exportPdf();
      await expect
        .element(screen.getByRole('alert'))
        .toHaveTextContent(EXPORT_FAILED_MESSAGE);
      expect(fonts.requested).not.toEqual([]);
      expect(names).toEqual([]);

      fonts.recover();
      restoreLimit();
      await exportPdf();
      await vi.waitFor(() => expect(names).toEqual(['공고 지원.pdf']), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
      expect(screen.getByRole('alert').query()).toBeNull();
    } finally {
      restoreLimit();
      await fonts.stop();
    }
  });
});
