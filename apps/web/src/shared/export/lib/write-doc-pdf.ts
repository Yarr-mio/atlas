import { A4_HEIGHT, A4_WIDTH } from '@/shared/export/lib/a4-page';
import {
  captureElement,
  readFontCss,
} from '@/shared/export/lib/capture-element';
import {
  type ExportImageSources,
  exportDocElements,
  keepsWithNext,
} from '@/shared/export/lib/doc-dom';
import type { ExportDoc } from '@/shared/export/lib/export-doc';
import type { ExportImages } from '@/shared/export/lib/export-images';
import { paginate } from '@/shared/export/lib/paginate';
import { type ExportPage, pdfFromPages } from '@/shared/export/lib/pdf-pages';
import { loadingFontsDone, withFonts } from '@/shared/export/lib/with-fonts';

const PAGE_WIDTH = A4_WIDTH;
const PAGE_HEIGHT = A4_HEIGHT;
/** 쪽 여백(px, 약 15mm) */
const PAGE_PADDING = 56;
/** 블록 사이(px). 쪽 요소의 gap과 같다 */
const BLOCK_GAP = 16;
/** 여백이 양쪽에 있다 */
const BOTH_SIDES = 2;
const CONTENT_WIDTH = PAGE_WIDTH - PAGE_PADDING * BOTH_SIDES;
const CONTENT_HEIGHT = PAGE_HEIGHT - PAGE_PADDING * BOTH_SIDES;
/** 화면 밖 자리를 쪽 폭보다 이만큼 더 왼쪽에 둔다(px) */
const OFFSCREEN_GAP = 100;
const PNG_TYPE = 'image/png';
const PAGE_CLASS = 'flex flex-col bg-surface font-sans text-body text-text';

const px = (value: number) => `${value}px`;

/** 쪽 하나(A4 폭, 여백, 블록 사이 간격). 쪽보다 긴 블록이 있으면 그만큼 길어진다 */
function pageElement(): HTMLElement {
  const page = document.createElement('div');
  page.className = PAGE_CLASS;
  page.style.width = px(PAGE_WIDTH);
  page.style.minHeight = px(PAGE_HEIGHT);
  page.style.padding = px(PAGE_PADDING);
  page.style.gap = px(BLOCK_GAP);
  return page;
}

/** 화면 밖 자리: 그려서 재고 그림으로 담는 동안만 둔다 */
function offscreenHost(): HTMLElement {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = px(-PAGE_WIDTH - OFFSCREEN_GAP);
  host.setAttribute('aria-hidden', 'true');
  return host;
}

function imageSources(images: ExportImages): ExportImageSources {
  return new Map(
    [...images].map(([assetId, image]) => [
      assetId,
      {
        image,
        url: URL.createObjectURL(new Blob([image.bytes], { type: PNG_TYPE })),
      },
    ]),
  );
}

/** 높이를 재기 전에 글꼴 · 이미지가 다 그려지기를 기다린다 */
async function settle(host: HTMLElement): Promise<void> {
  await withFonts((receiving) => {
    // 배치를 계산해야 브라우저가 쓰는 글꼴을 받기 시작한다
    host.getBoundingClientRect();
    return loadingFontsDone(receiving);
  });
  await Promise.all(
    [...host.querySelectorAll('img')].map((img) =>
      img.decode().catch(() => undefined),
    ),
  );
}

/** 블록 요소를 한 단에 그려 높이를 재고, 쪽마다 나눠 담는다 */
function layoutPages(
  host: HTMLElement,
  doc: ExportDoc,
  blocks: readonly HTMLElement[],
): HTMLElement[] {
  const groups = paginate(
    blocks.map((block, index) => ({
      height: block.getBoundingClientRect().height,
      // 첫 요소는 머리 제목이라 문서 블록이 하나씩 밀린다
      keepWithNext: index > 0 && keepsWithNext(doc.blocks[index - 1]),
    })),
    CONTENT_HEIGHT,
    BLOCK_GAP,
  );
  host.replaceChildren();
  return groups.map((group) => {
    const page = pageElement();
    page.append(...group.map((index) => blocks[index]!));
    host.append(page);
    return page;
  });
}

/**
 * 문서 → PDF: 화면과 같은 모양으로 A4 쪽에 나눠 그린 뒤 쪽마다 그림으로 담는다(글자 선택은 안 된다).
 * 블록 사이에서 쪽을 나누고 제목은 다음 블록과 함께 둔다. 못 읽은 이미지는 자리 표시로 들어간다
 */
export async function writeDocPdf(
  doc: ExportDoc,
  images: ExportImages,
): Promise<Blob> {
  const sources = imageSources(images);
  const host = offscreenHost();
  document.body.append(host);
  try {
    const blocks = exportDocElements(doc, sources, CONTENT_WIDTH);
    const column = pageElement();
    column.style.minHeight = '';
    column.append(...blocks);
    host.append(column);
    await settle(host);
    const pages = layoutPages(host, doc, blocks);
    const fontCss = await readFontCss();
    const captured: ExportPage[] = [];
    for (const page of pages) {
      captured.push(
        await captureElement(page, {
          width: PAGE_WIDTH,
          height: Math.max(PAGE_HEIGHT, page.scrollHeight),
          fontCss,
        }),
      );
    }
    return await pdfFromPages(captured);
  } finally {
    host.remove();
    sources.forEach(({ url }) => URL.revokeObjectURL(url));
  }
}
