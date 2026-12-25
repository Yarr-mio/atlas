import type {
  IParagraphOptions,
  Paragraph as DocxParagraph,
  ParagraphChild,
  Table as DocxTable,
  TextRun as DocxTextRun,
} from 'docx';
import {
  type ExportBlock,
  ExportBlockType,
  type ExportDoc,
  type ExportHeadingLevel,
  type ExportRun,
  LINE_BREAK,
} from '@/shared/export/lib/export-doc';
import {
  exportImageHeight,
  exportImageWidth,
  IMAGE_PLACEHOLDER_TEXT,
} from '@/shared/export/lib/export-image-size';
import type { ExportImages } from '@/shared/export/lib/export-images';

type Docx = typeof import('docx');
type DocxChild = DocxParagraph | DocxTable;

const DOCX_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ORDERED_LIST = 'ordered';
/** 번호 목록 수준(Word 한도 9단) */
const LIST_LEVELS = 9;
/** 한 수준 들여쓰기(twip, 0.5인치) */
const INDENT_STEP = 720;
const HANGING_INDENT = 360;
/** 인용 왼쪽 선 두께(1/8pt) · 글과의 간격(pt) */
const QUOTE_BORDER_SIZE = 12;
const QUOTE_BORDER_SPACE = 8;
const MONO_FONT = 'Courier New';
const FULL_WIDTH_PERCENT = 100;
/** Word 기본 쪽(A4 · 여백 1인치)의 본문 폭(px · twip) */
const PAGE_CONTENT_WIDTH = 600;
const PAGE_CONTENT_TWIPS = 9026;
/** 목록 한 단 들여쓰기와 표 칸 양쪽 여백(px), 이미지가 넘지 않을 폭 계산 */
const INDENT_STEP_PX = 48;
const CELL_PADDING_PX = 15;

interface BlockContext {
  /** 목록 안 깊이(0 = 목록 밖) */
  readonly depth: number;
  readonly quote: boolean;
  /** 이미지가 넘지 않을 폭(px) */
  readonly width: number;
}

const TOP: BlockContext = {
  depth: 0,
  quote: false,
  width: PAGE_CONTENT_WIDTH,
};

/** 문서 블록 → Word 문단 · 표. 번호 목록마다 instance를 새로 매겨 1부터 센다 */
class DocxBuilder {
  private nextList = 0;

  constructor(
    private readonly docx: Docx,
    private readonly images: ExportImages,
  ) {}

  runs(runs: readonly ExportRun[]): DocxTextRun[] {
    const { TextRun } = this.docx;
    return runs.flatMap((run) =>
      run.text.split(LINE_BREAK).map(
        (text, index) =>
          new TextRun({
            text,
            ...(index > 0 ? { break: 1 } : {}),
            ...(run.bold ? { bold: true } : {}),
            ...(run.italic ? { italics: true } : {}),
            ...(run.strike ? { strike: true } : {}),
            ...(run.code ? { font: MONO_FONT } : {}),
          }),
      ),
    );
  }

  private paragraph(
    children: readonly ParagraphChild[],
    context: BlockContext,
    extra: IParagraphOptions = {},
  ): DocxParagraph {
    const { Paragraph, BorderStyle } = this.docx;
    return new Paragraph({
      children,
      ...(context.depth > 0
        ? { indent: { left: INDENT_STEP * context.depth } }
        : {}),
      ...(context.quote
        ? {
            border: {
              left: {
                style: BorderStyle.SINGLE,
                size: QUOTE_BORDER_SIZE,
                space: QUOTE_BORDER_SPACE,
                color: 'auto',
              },
            },
          }
        : {}),
      ...extra,
    });
  }

  private heading(level: ExportHeadingLevel) {
    const { HeadingLevel } = this.docx;
    const levels = [
      HeadingLevel.HEADING_1,
      HeadingLevel.HEADING_2,
      HeadingLevel.HEADING_3,
      HeadingLevel.HEADING_4,
      HeadingLevel.HEADING_5,
    ] as const;
    return levels[level - 1];
  }

  private list(
    block: Extract<ExportBlock, { type: 'list' }>,
    context: BlockContext,
  ): DocxChild[] {
    const instance = (this.nextList += 1);
    const level = context.depth;
    return block.items.flatMap((item) => {
      const [first, ...rest] = item;
      const marker = block.ordered
        ? { numbering: { reference: ORDERED_LIST, level, instance } }
        : { bullet: { level } };
      const head =
        first?.type === ExportBlockType.Paragraph
          ? [this.paragraph(this.runs(first.runs), TOP, marker)]
          : [this.paragraph([], TOP, marker)];
      const body = first?.type === ExportBlockType.Paragraph ? rest : item;
      return [
        ...head,
        ...this.blocks(body, {
          ...context,
          depth: context.depth + 1,
          width: context.width - INDENT_STEP_PX,
        }),
      ];
    });
  }

  private table(
    block: Extract<ExportBlock, { type: 'table' }>,
    context: BlockContext,
  ): DocxTable {
    const { Table, TableRow, TableCell, WidthType, Paragraph } = this.docx;
    const columns = Math.max(1, ...block.rows.map((row) => row.cells.length));
    const inCell = {
      ...TOP,
      width: context.width / columns - CELL_PADDING_PX,
    };
    return new Table({
      width: { size: FULL_WIDTH_PERCENT, type: WidthType.PERCENTAGE },
      // 표 폭을 퍼센트로만 두면 Word 밖(미리보기 · 다른 편집기)에서 내용 폭으로 줄어 열 폭도 적는다
      columnWidths: Array.from(
        { length: columns },
        () => PAGE_CONTENT_TWIPS / columns,
      ),
      rows: block.rows.map(
        (row) =>
          new TableRow({
            tableHeader: row.header,
            children: row.cells.map((cell) => {
              const content = this.blocks(
                row.header ? boldCell(cell) : cell,
                inCell,
              );
              return new TableCell({
                children: content.length > 0 ? content : [new Paragraph({})],
              });
            }),
          }),
      ),
    });
  }

  private image(
    block: Extract<ExportBlock, { type: 'image' }>,
    context: BlockContext,
  ): DocxParagraph {
    const { ImageRun, TextRun, AlignmentType } = this.docx;
    const image = this.images.get(block.assetId);
    const alignment = {
      left: AlignmentType.LEFT,
      center: AlignmentType.CENTER,
      right: AlignmentType.RIGHT,
    }[block.align];
    if (!image) {
      return this.paragraph(
        [new TextRun({ text: IMAGE_PLACEHOLDER_TEXT, italics: true })],
        context,
        { alignment },
      );
    }
    const width = exportImageWidth(block, image, context.width);
    return this.paragraph(
      [
        new ImageRun({
          type: 'png',
          data: image.bytes,
          transformation: {
            width,
            height: exportImageHeight(image, width),
          },
        }),
      ],
      context,
      { alignment },
    );
  }

  block(block: ExportBlock, context: BlockContext): DocxChild[] {
    switch (block.type) {
      case ExportBlockType.Heading:
        return [
          this.paragraph(this.runs(block.runs), context, {
            heading: this.heading(block.level),
          }),
        ];
      case ExportBlockType.Paragraph:
        return [this.paragraph(this.runs(block.runs), context)];
      case ExportBlockType.List:
        return this.list(block, context);
      case ExportBlockType.Quote:
        return this.blocks(block.blocks, { ...context, quote: true });
      case ExportBlockType.Code:
        return [
          this.paragraph(
            this.runs([{ text: block.text, code: true }]),
            context,
          ),
        ];
      case ExportBlockType.Rule:
        return [this.rule(context)];
      case ExportBlockType.Table:
        return [this.table(block, context)];
      case ExportBlockType.Image:
        return [this.image(block, context)];
    }
  }

  private rule(context: BlockContext): DocxParagraph {
    const { BorderStyle } = this.docx;
    return this.paragraph([], context, {
      border: { bottom: { style: BorderStyle.SINGLE, color: 'auto' } },
    });
  }

  blocks(blocks: readonly ExportBlock[], context: BlockContext): DocxChild[] {
    return blocks.flatMap((block) => this.block(block, context));
  }
}

/** 머리 칸 글자는 굵게 */
function boldCell(cell: readonly ExportBlock[]): ExportBlock[] {
  return cell.map((block) =>
    block.type === ExportBlockType.Paragraph
      ? { ...block, runs: block.runs.map((run) => ({ ...run, bold: true })) }
      : block,
  );
}

function orderedLevels(docx: Docx) {
  return Array.from({ length: LIST_LEVELS }, (_, level) => ({
    level,
    format: docx.LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: docx.AlignmentType.START,
    style: {
      paragraph: {
        indent: {
          left: INDENT_STEP * (level + 1),
          hanging: HANGING_INDENT,
        },
      },
    },
  }));
}

/** 문서 → Word(.docx) 파일. docx는 이때 받는다 */
export async function writeDocx(
  doc: ExportDoc,
  images: ExportImages,
): Promise<Blob> {
  const docx = await import('docx');
  const { Document, Packer, Paragraph, HeadingLevel, AlignmentType } = docx;
  const builder = new DocxBuilder(docx, images);
  const file = new Document({
    numbering: {
      config: [{ reference: ORDERED_LIST, levels: orderedLevels(docx) }],
    },
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
            children: builder.runs([{ text: doc.title }]),
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: builder.runs([{ text: doc.subtitle }]),
          }),
          ...builder.blocks(doc.blocks, TOP),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(file);
  return new Blob([blob], { type: DOCX_TYPE });
}
