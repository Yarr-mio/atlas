import { PrdMarkType, type PrdNode, PrdNodeType } from '@polaris/schema';
import type { ReactNode } from 'react';
import { blockPlaceholder } from '@/features/qa/lib/incident-placeholder';

const N = PrdNodeType.enum;
const M = PrdMarkType.enum;

/** 절 제목이 h2라 본문 제목은 h3부터 */
const HEADING_TAGS = ['h3', 'h4', 'h5', 'h6'] as const;
const CELL_CLASS = 'border border-border px-2.5 py-1.5 text-left align-top';

function markedText(text: string, marks: object | undefined): ReactNode {
  const has = (mark: PrdMarkType) => marks !== undefined && mark in marks;
  let node: ReactNode = text;
  if (has(M.code)) {
    node = <code className="rounded-sm bg-surface-muted px-1">{node}</code>;
  }
  if (has(M.strike)) {
    node = <s>{node}</s>;
  }
  if (has(M.em)) {
    node = <em>{node}</em>;
  }
  return has(M.strong) ? <strong>{node}</strong> : node;
}

const BLOCK: Partial<
  Record<
    PrdNodeType,
    (children: ReactNode, attrs: Record<string, unknown>) => ReactNode
  >
> = {
  [N.paragraph]: (children) => <p className="min-h-6">{children}</p>,
  [N.heading]: (children, attrs) => {
    const Tag = HEADING_TAGS[Number(attrs.level) - 1] ?? 'h6';
    return <Tag className="text-h3 font-semibold">{children}</Tag>;
  },
  [N.bullet_list]: (children) => <ul className="list-disc pl-6">{children}</ul>,
  [N.ordered_list]: (children) => (
    <ol className="list-decimal pl-6">{children}</ol>
  ),
  [N.list_item]: (children) => <li>{children}</li>,
  [N.blockquote]: (children) => (
    <blockquote className="flex flex-col gap-2 border-l-3 border-border-strong pl-3 text-text-secondary">
      {children}
    </blockquote>
  ),
  [N.code_block]: (children) => (
    <pre className="rounded-control bg-surface-muted p-3 whitespace-pre-wrap">
      <code>{children}</code>
    </pre>
  ),
  [N.horizontal_rule]: () => <hr className="border-border" />,
  [N.hard_break]: () => <br />,
  [N.table]: (children) => (
    <table className="w-full table-fixed border-collapse text-body-sm break-words">
      <tbody>{children}</tbody>
    </table>
  ),
  [N.table_row]: (children) => <tr>{children}</tr>,
  [N.table_header]: (children) => (
    <th scope="col" className={`${CELL_CLASS} bg-surface-subtle font-semibold`}>
      {children}
    </th>
  ),
  [N.table_cell]: (children) => <td className={CELL_CLASS}>{children}</td>,
};

function Block({ node }: { node: PrdNode }) {
  if ('text' in node) {
    return markedText(node.text, node.marks);
  }
  if (!('content' in node)) {
    return null;
  }
  const placeholder = blockPlaceholder(node);
  return BLOCK[node.type]?.(
    <>
      <QaIncidentBlocks nodes={node.content} />
      {placeholder && (
        <span className="text-text-placeholder">{placeholder}</span>
      )}
    </>,
    node.attrs ?? {},
  );
}

/** 장애 리포트 본문 블록을 읽기 전용으로 그림 */
export function QaIncidentBlocks({ nodes }: { nodes: readonly PrdNode[] }) {
  return nodes.map((node, index) => <Block key={index} node={node} />);
}
