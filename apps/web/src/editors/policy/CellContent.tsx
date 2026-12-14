import { CellBlock, CellMark, parseCellFormat } from '@polaris/doc-model';
import { cx } from '@/ui';

const BLOCK_CLASS: Readonly<Record<CellBlock, string>> = {
  [CellBlock.Paragraph]: '',
  [CellBlock.Heading1]: 'text-h1 font-bold',
  [CellBlock.Heading2]: 'text-h2 font-bold',
  [CellBlock.Heading3]: 'text-h3 font-semibold',
  [CellBlock.Heading4]: 'text-body font-semibold',
  [CellBlock.Bullet]: 'list-disc pl-4',
  [CellBlock.Ordered]: 'list-decimal pl-4',
  [CellBlock.Quote]: 'border-l-2 border-border-strong pl-2 text-text-secondary',
  [CellBlock.Code]:
    'rounded-sm bg-surface-muted px-1.5 py-1 font-mono text-code',
  [CellBlock.Divider]: 'border-t border-border pt-1',
};

const MARK_CLASS: Readonly<Record<CellMark, string>> = {
  [CellMark.Bold]: 'font-bold',
  [CellMark.Italic]: 'italic',
  [CellMark.Strike]: 'line-through',
  [CellMark.InlineCode]: 'rounded-sm bg-surface-muted px-1 font-mono text-code',
};

const LINE_BREAK = '\n';
const LIST_BLOCKS: ReadonlySet<CellBlock> = new Set([
  CellBlock.Bullet,
  CellBlock.Ordered,
]);

export interface CellContentProps {
  value: string;
  format: string | undefined;
}

/** 셀 값을 서식대로 그린다. 서식은 셀 전체에 걸린다(목록은 줄마다 항목) */
export function CellContent({ value, format }: CellContentProps) {
  const { block, marks } = parseCellFormat(format);
  const markClass = cx(...marks.map((mark) => MARK_CLASS[mark]));
  if (LIST_BLOCKS.has(block)) {
    const List = block === CellBlock.Ordered ? 'ol' : 'ul';
    return (
      <List className={BLOCK_CLASS[block]}>
        {value.split(LINE_BREAK).map((line, index) => (
          <li key={index} className={markClass}>
            {line}
          </li>
        ))}
      </List>
    );
  }
  return (
    <div className={cx('break-words whitespace-pre-wrap', BLOCK_CLASS[block])}>
      <span className={markClass}>{value}</span>
    </div>
  );
}
