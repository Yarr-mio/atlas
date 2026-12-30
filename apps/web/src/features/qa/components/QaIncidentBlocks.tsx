import {
  PRD_IMAGE_NODE,
  PrdMarkType,
  PrdNodeType,
  QA_INCIDENT_FIELD_NODE,
  type QaIncidentNode,
} from '@polaris/schema';
import type { ReactNode } from 'react';
import { FieldBadge } from '@/editors/incident';
import { QaIncidentImage } from '@/features/qa/components/QaIncidentImage';
import { blockPlaceholder } from '@/features/qa/lib/incident-placeholder';
import { LinkedText } from '@/shared/linked-text';
import type { AssetUrlResolver } from '@/shared/asset-url-cache';

const N = PrdNodeType.enum;
const M = PrdMarkType.enum;

/** 절 제목이 h2라 본문 제목은 h3부터 */
const HEADING_TAGS = ['h3', 'h4', 'h5', 'h6'] as const;
/** 편집기의 제목 크기와 같음 */
const HEADING_TEXT = ['text-h1', 'text-h2', 'text-h3', 'text-h3'] as const;
const CELL_CLASS =
  'border-r border-border px-3 align-top last:border-r-0 [tr:not(:last-child)>&]:border-b';

function markedText(text: string, marks: object | undefined): ReactNode {
  const has = (mark: PrdMarkType) => marks !== undefined && mark in marks;
  let node: ReactNode = <LinkedText text={text} />;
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
  [N.paragraph]: (children) => <p className="min-h-[1lh]">{children}</p>,
  [N.heading]: (children, attrs) => {
    const index = Number(attrs.level) - 1;
    const Tag = HEADING_TAGS[index] ?? 'h6';
    const size = HEADING_TEXT[index] ?? 'text-h3';
    return <Tag className={`${size} font-semibold`}>{children}</Tag>;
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
    <table className="w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-control border border-border text-body-sm break-words has-[tr:nth-child(2)>th]:[&_tr:first-child>th:first-child]:w-40">
      <tbody>{children}</tbody>
    </table>
  ),
  [N.table_row]: (children) => <tr>{children}</tr>,
  [N.table_header]: (children) => (
    <th
      scope="col"
      className={`${CELL_CLASS} bg-surface-subtle py-2 text-center font-medium text-text-secondary`}
    >
      {children}
    </th>
  ),
  [N.table_cell]: (children) => (
    <td className={`${CELL_CLASS} py-2.5 text-left`}>{children}</td>
  ),
};

function Block({
  node,
  resolveUrl,
}: {
  node: QaIncidentNode;
  resolveUrl: AssetUrlResolver;
}) {
  if ('text' in node) {
    return markedText(node.text, node.marks);
  }
  if (node.type === QA_INCIDENT_FIELD_NODE) {
    return <FieldBadge attrs={node.attrs} />;
  }
  if (node.type === PRD_IMAGE_NODE) {
    return <QaIncidentImage attrs={node.attrs} resolveUrl={resolveUrl} />;
  }
  const placeholder = blockPlaceholder(node);
  return BLOCK[node.type]?.(
    <>
      <QaIncidentBlocks nodes={node.content} resolveUrl={resolveUrl} />
      {placeholder && (
        <span className="text-body-sm text-text-placeholder [td_&]:text-caption [th_&]:text-caption">
          {placeholder}
        </span>
      )}
    </>,
    node.attrs ?? {},
  );
}

/** 장애 리포트 본문 블록을 읽기 전용으로 그림 */
export function QaIncidentBlocks({
  nodes,
  resolveUrl,
}: {
  nodes: readonly QaIncidentNode[];
  /** 이미지 파일의 주소 받기 */
  resolveUrl: AssetUrlResolver;
}) {
  return nodes.map((node, index) => (
    <Block key={index} node={node} resolveUrl={resolveUrl} />
  ));
}
