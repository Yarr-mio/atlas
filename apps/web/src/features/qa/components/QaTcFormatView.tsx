import type { MouseEvent } from 'react';
import {
  QaTcFormatBlockKind,
  qaTcFormatBlocks,
  qaTcFormatSpans,
  type QaTcFormatSpan,
} from '@/features/qa/lib/qa-tc-cell-format';
import { cx } from '@/ui';

function SpanText({ span }: { span: QaTcFormatSpan }) {
  return (
    <span
      className={cx(
        span.bold && 'font-semibold',
        span.italic && 'italic',
        span.strike && 'line-through',
        span.code &&
          'rounded-sm bg-surface-subtle px-0.5 font-mono text-caption',
      )}
    >
      {span.text}
    </span>
  );
}

function LineText({ text }: { text: string }) {
  return (
    <>
      {qaTcFormatSpans(text).map((span, index) => (
        <SpanText key={`${span.text}-${index}`} span={span} />
      ))}
    </>
  );
}

/** 칸 글의 목록과 글자 서식 표시 */
export function QaTcFormatView({
  value,
  onEdit,
}: {
  value: string;
  onEdit?: (event: MouseEvent) => void;
}) {
  const blocks = qaTcFormatBlocks(value);
  return (
    <div
      className={cx(
        'min-h-7 cursor-text px-2 py-1 text-body-sm text-text',
        onEdit && 'after:absolute after:inset-0',
      )}
      onClick={onEdit}
    >
      {blocks.map((block, index) => {
        if (block.kind === QaTcFormatBlockKind.code) {
          return (
            <pre
              key={index}
              className="overflow-auto rounded-sm bg-surface-subtle p-1 font-mono text-caption"
            >
              {block.text}
            </pre>
          );
        }
        if (
          block.kind === QaTcFormatBlockKind.bullet ||
          block.kind === QaTcFormatBlockKind.ordered
        ) {
          const bullet = block.kind === QaTcFormatBlockKind.bullet;
          const List = bullet ? 'ul' : 'ol';
          return (
            <List
              key={index}
              className={bullet ? 'list-disc pl-4' : 'list-decimal pl-4'}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <LineText text={item} />
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={index}>
            <LineText text={block.text} />
          </p>
        );
      })}
    </div>
  );
}
