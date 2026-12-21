/** 글자 한 조각과 서식(굵게 · 기울임 · 취소선 · 인라인 코드). 줄바꿈은 글자 안 `\n` */
export interface ExportRun {
  readonly text: string;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly strike?: boolean;
  readonly code?: boolean;
}

export const LINE_BREAK = '\n';

export const ExportAlign = {
  Left: 'left',
  Center: 'center',
  Right: 'right',
} as const;
export type ExportAlign = (typeof ExportAlign)[keyof typeof ExportAlign];

export const ExportBlockType = {
  Heading: 'heading',
  Paragraph: 'paragraph',
  List: 'list',
  Quote: 'quote',
  Code: 'code',
  Rule: 'rule',
  Table: 'table',
  Image: 'image',
} as const;

/** 제목 수준: 1이 가장 크다(문서의 절 제목) */
export type ExportHeadingLevel = 1 | 2 | 3 | 4 | 5;

export interface ExportTableRow {
  readonly header: boolean;
  readonly cells: readonly (readonly ExportBlock[])[];
}

export type ExportBlock =
  | {
      readonly type: typeof ExportBlockType.Heading;
      readonly level: ExportHeadingLevel;
      readonly runs: readonly ExportRun[];
    }
  | {
      readonly type: typeof ExportBlockType.Paragraph;
      readonly runs: readonly ExportRun[];
    }
  | {
      readonly type: typeof ExportBlockType.List;
      readonly ordered: boolean;
      readonly items: readonly (readonly ExportBlock[])[];
    }
  | {
      readonly type: typeof ExportBlockType.Quote;
      readonly blocks: readonly ExportBlock[];
    }
  | { readonly type: typeof ExportBlockType.Code; readonly text: string }
  | { readonly type: typeof ExportBlockType.Rule }
  | {
      readonly type: typeof ExportBlockType.Table;
      readonly rows: readonly ExportTableRow[];
    }
  | {
      readonly type: typeof ExportBlockType.Image;
      readonly assetId: string;
      /** 문서에 정한 너비(px). 없으면 그림 크기(쪽 폭을 넘으면 쪽 폭) */
      readonly width?: number;
      readonly align: ExportAlign;
    };

/** Word · PDF로 내보낼 문서: 머리 제목 두 줄 + 블록 */
export interface ExportDoc {
  readonly title: string;
  readonly subtitle: string;
  readonly blocks: readonly ExportBlock[];
}

function childBlocks(block: ExportBlock): readonly ExportBlock[] {
  switch (block.type) {
    case ExportBlockType.List:
      return block.items.flat();
    case ExportBlockType.Quote:
      return block.blocks;
    case ExportBlockType.Table:
      return block.rows.flatMap((row) => row.cells.flat());
    default:
      return [];
  }
}

/** 문서 안 이미지 파일 id(겹치지 않게, 나온 순서) */
export function exportImageIds(doc: ExportDoc): string[] {
  const ids = new Set<string>();
  const visit = (blocks: readonly ExportBlock[]) => {
    for (const block of blocks) {
      if (block.type === ExportBlockType.Image) {
        ids.add(block.assetId);
      }
      visit(childBlocks(block));
    }
  };
  visit(doc.blocks);
  return [...ids];
}
