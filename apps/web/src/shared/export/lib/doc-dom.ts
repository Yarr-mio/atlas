import {
  type ExportBlock,
  ExportBlockType,
  type ExportDoc,
  type ExportHeadingLevel,
  type ExportRun,
} from '@/shared/export/lib/export-doc';
import {
  exportImageHeight,
  exportImageWidth,
  IMAGE_PLACEHOLDER_TEXT,
} from '@/shared/export/lib/export-image-size';
import type { ExportImage } from '@/shared/export/lib/export-images';

/** 이미지 파일 id → 그림과 보여 줄 주소 */
export type ExportImageSources = ReadonlyMap<
  string,
  { readonly image: ExportImage; readonly url: string }
>;

const HEADING_CLASS: Readonly<Record<ExportHeadingLevel, string>> = {
  1: 'text-h1 font-bold',
  2: 'text-h2 font-bold',
  3: 'text-h3 font-bold',
  4: 'text-body-lg font-bold',
  5: 'text-body font-bold',
};

const ALIGN_CLASS = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
} as const;

const TEXT_CLASS = 'whitespace-pre-wrap break-words';
const STACK_CLASS = 'flex flex-col gap-2';
const CELL_CLASS = 'border border-border px-2.5 py-1.5 align-top';
const HEADER_CELL_CLASS = 'bg-surface-subtle font-semibold';

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

function runNode(run: ExportRun): Node {
  let node: Node = document.createTextNode(run.text);
  if (run.code) {
    node = element('code', 'rounded-sm bg-surface-subtle px-1 font-mono', [
      node,
    ]);
  }
  if (run.strike) {
    node = element('s', '', [node]);
  }
  if (run.italic) {
    node = element('em', '', [node]);
  }
  if (run.bold) {
    node = element('strong', 'font-bold', [node]);
  }
  return node;
}

const runNodes = (runs: readonly ExportRun[]) => runs.map(runNode);

/** 문서 블록 → 화면과 같은 모양의 HTML 요소(PDF 쪽에 넣는다) */
class DocDom {
  constructor(
    private readonly images: ExportImageSources,
    /** 이미지가 넘지 않을 폭(쪽 본문 폭, px) */
    private readonly maxWidth: number,
  ) {}

  private stack(blocks: readonly ExportBlock[]): HTMLElement {
    return element(
      'div',
      STACK_CLASS,
      blocks.map((block) => this.block(block)),
    );
  }

  private list(block: Extract<ExportBlock, { type: 'list' }>): HTMLElement {
    const items = block.items.map((item) =>
      element('li', '', [this.stack(item)]),
    );
    return block.ordered
      ? element('ol', 'list-decimal pl-6', items)
      : element('ul', 'list-disc pl-6', items);
  }

  private table(block: Extract<ExportBlock, { type: 'table' }>): HTMLElement {
    const rows = block.rows.map((row) =>
      element(
        'tr',
        '',
        row.cells.map((cell) =>
          element(
            row.header ? 'th' : 'td',
            row.header ? `${CELL_CLASS} ${HEADER_CELL_CLASS}` : CELL_CLASS,
            [this.stack(cell)],
          ),
        ),
      ),
    );
    return element('table', 'w-full table-fixed border-collapse text-left', [
      element('tbody', '', rows),
    ]);
  }

  private image(block: Extract<ExportBlock, { type: 'image' }>): HTMLElement {
    const source = this.images.get(block.assetId);
    const frame = element('div', `flex ${ALIGN_CLASS[block.align]}`);
    if (!source) {
      frame.append(
        element(
          'div',
          'rounded-sm border border-dashed border-border-strong px-4 py-6 text-text-tertiary',
          [IMAGE_PLACEHOLDER_TEXT],
        ),
      );
      return frame;
    }
    const img = element('img', 'block rounded-sm');
    const width = exportImageWidth(block, source.image, this.maxWidth);
    img.src = source.url;
    img.width = width;
    img.height = exportImageHeight(source.image, width);
    frame.append(img);
    return frame;
  }

  block(block: ExportBlock): HTMLElement {
    switch (block.type) {
      case ExportBlockType.Heading:
        return element(
          'p',
          `${HEADING_CLASS[block.level]} ${TEXT_CLASS}`,
          runNodes(block.runs),
        );
      case ExportBlockType.Paragraph:
        return element('p', TEXT_CLASS, runNodes(block.runs));
      case ExportBlockType.List:
        return this.list(block);
      case ExportBlockType.Quote:
        return element('blockquote', 'border-l-2 border-border pl-4', [
          this.stack(block.blocks),
        ]);
      case ExportBlockType.Code:
        return element(
          'pre',
          `rounded-control bg-surface-subtle p-3 font-mono text-code ${TEXT_CLASS}`,
          [block.text],
        );
      case ExportBlockType.Rule:
        return element('hr', 'border-border-subtle');
      case ExportBlockType.Table:
        return this.table(block);
      case ExportBlockType.Image:
        return this.image(block);
    }
  }
}

/**
 * 문서 → 쪽에 나눠 넣을 블록 요소들. 첫 요소는 머리 제목 두 줄이다.
 * 이미지는 쪽 본문 폭(contentWidth)을 넘지 않는다
 */
export function exportDocElements(
  doc: ExportDoc,
  images: ExportImageSources,
  contentWidth: number,
): HTMLElement[] {
  const dom = new DocDom(images, contentWidth);
  const header = element('header', 'flex flex-col items-center gap-1', [
    element('p', 'text-title font-bold', [doc.title]),
    element('p', 'text-body-sm text-text-accent', [doc.subtitle]),
  ]);
  return [header, ...doc.blocks.map((block) => dom.block(block))];
}

/** 쪽 나누기에서 다음 블록과 함께 둘 요소(제목) */
export const keepsWithNext = (block: ExportBlock | undefined): boolean =>
  block?.type === ExportBlockType.Heading;
