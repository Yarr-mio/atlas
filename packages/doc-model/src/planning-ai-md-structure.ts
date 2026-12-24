import {
  type DocItem,
  type DocumentContent,
  FlowItemType,
  IaItemType,
  PlanningKind,
  PolicyItemType,
  ScreenClickAction,
  ScreenNodeType,
} from '@polaris/schema';
import { oneLine } from './fixed-doc-markdown.ts';

const TEXT_PREVIEW_MAX = 40;

/** 코드 포인트 기준 결정적 문자열 비교(로케일 의존 제거) */
export function compareCodePoint(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

type ItemEntry = readonly [string, DocItem];

function isActiveType(item: DocItem, type: string): boolean {
  return item.deleted !== true && item.type === type;
}

function sortEntries(entries: readonly ItemEntry[]): ItemEntry[] {
  return [...entries].sort(
    ([idA, a], [idB, b]) =>
      compareCodePoint(a.pos, b.pos) || compareCodePoint(idA, idB),
  );
}

function stringField(item: DocItem, key: string): string | null {
  const value = item[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function policySummary(content: DocumentContent): string | null {
  const entries = Object.entries(content.items);
  const tables = sortEntries(
    entries.filter(([, item]) =>
      isActiveType(item, PolicyItemType.enum.policy_table),
    ),
  );
  if (tables.length === 0) {
    return null;
  }
  const columns = sortEntries(
    entries.filter(([, item]) =>
      isActiveType(item, PolicyItemType.enum.policy_column),
    ),
  );
  const lines = tables.flatMap(([tableId, table]) => {
    const title = oneLine(stringField(table, 'title') ?? tableId);
    const cols = columns
      .filter(([, col]) => col.table === tableId)
      .map(([colId, col]) => {
        const colTitle = oneLine(stringField(col, 'title') ?? colId);
        const role = stringField(col, 'role');
        const roleTag = role ? ` [${role}]` : '';
        return `  - columnId: ${colId} (${colTitle}${roleTag})`;
      });
    return [`- tableId: ${tableId} (${title})`, ...cols];
  });
  return `\n## 구조 요약\n${lines.join('\n')}\n`;
}

function flowSummary(content: DocumentContent): string | null {
  const entries = Object.entries(content.items);
  const flows = sortEntries(
    entries.filter(([, item]) => isActiveType(item, FlowItemType.enum.flow)),
  );
  const edges = sortEntries(
    entries.filter(([, item]) =>
      isActiveType(item, FlowItemType.enum.flow_edge),
    ),
  );
  if (flows.length === 0 && edges.length === 0) {
    return null;
  }
  const flowLines = flows.map(
    ([flowId, flow]) =>
      `- flowId: ${flowId} (${oneLine(stringField(flow, 'title') ?? flowId)})`,
  );
  const edgeLines = edges.map(([edgeId, edge]) => {
    const flowId = stringField(edge, 'flow') ?? '';
    const from = stringField(edge, 'from') ?? '';
    const to = stringField(edge, 'to') ?? '';
    const title = stringField(edge, 'title');
    const label = title ? ` (${oneLine(title)})` : '';
    return `- edgeId: ${edgeId} flow=${flowId} ${from} -> ${to}${label}`;
  });
  return `\n## 구조 요약\n${[...flowLines, ...edgeLines].join('\n')}\n`;
}

function iaSummary(content: DocumentContent): string | null {
  const links = sortEntries(
    Object.entries(content.items).filter(([, item]) =>
      isActiveType(item, IaItemType.enum.ia_link),
    ),
  );
  if (links.length === 0) {
    return null;
  }
  const lines = links.map(([linkId, link]) => {
    const from = stringField(link, 'from') ?? '';
    const to = stringField(link, 'to') ?? '';
    const direction = stringField(link, 'direction') ?? '';
    const title = stringField(link, 'title');
    const label = title ? ` (${oneLine(title)})` : '';
    return `- linkId: ${linkId} (${direction}) ${from} -> ${to}${label}`;
  });
  return `\n## 구조 요약\n${lines.join('\n')}\n`;
}

function numberField(item: DocItem, key: string): number {
  const value = item[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function previewText(value: string): string {
  const line = oneLine(value);
  return line.length > TEXT_PREVIEW_MAX
    ? `${line.slice(0, TEXT_PREVIEW_MAX - 1)}…`
    : line;
}

function clickSummary(item: DocItem): string {
  const action = stringField(item, 'clickAction');
  const target = stringField(item, 'clickTarget');
  if (action === ScreenClickAction.enum.navigate && target) {
    return `click=navigate:${target}`;
  }
  return action === ScreenClickAction.enum.back ? 'click=back' : '';
}

function formatScreenNodeLine(nodeId: string, item: DocItem): string {
  const type = stringField(item, 'type') ?? '';
  const parent = stringField(item, 'parent') ?? 'root';
  const rect = `(${numberField(item, 'x')},${numberField(item, 'y')},${numberField(item, 'width')},${numberField(item, 'height')})`;
  const name = stringField(item, 'name');
  const screenId = stringField(item, 'screenId');
  const text = stringField(item, 'text');
  const extras = [
    name ? `name="${previewText(name)}"` : '',
    screenId ? `screenId=${oneLine(screenId)}` : '',
    item.start === true ? 'start' : '',
    clickSummary(item),
    text ? `text="${previewText(text)}"` : '',
  ].filter(Boolean);
  const suffix = extras.length > 0 ? ` ${extras.join(' ')}` : '';
  return `- nodeId: ${nodeId} (${type}) parent=${parent} rect=${rect}${suffix}`;
}

function screensSummary(content: DocumentContent): string | null {
  const nodes = sortEntries(
    Object.entries(content.items).filter(
      ([, item]) =>
        item.deleted !== true && ScreenNodeType.safeParse(item.type).success,
    ),
  );
  if (nodes.length === 0) {
    return null;
  }
  const lines = nodes.map(([nodeId, item]) =>
    formatScreenNodeLine(nodeId, item),
  );
  return `\n## 구조 요약\n${lines.join('\n')}\n`;
}

/** policy · flow · ia · screens 편집 도구 호출에 필요한 내부 구조 ID 요약 */
export function structureSummarySection(
  content: DocumentContent,
  documentType: PlanningKind,
): string | null {
  if (documentType === PlanningKind.enum.policy) {
    return policySummary(content);
  }
  if (documentType === PlanningKind.enum.flow) {
    return flowSummary(content);
  }
  if (documentType === PlanningKind.enum.ia) {
    return iaSummary(content);
  }
  if (documentType === PlanningKind.enum.screens) {
    return screensSummary(content);
  }
  return null;
}

/** 항목 본문에 붙일 상위 구조 ID 메타 줄(policy 행 → tableId, flow 단계 → flowId) */
export function itemStructureLines(
  itemKey: string,
  content: DocumentContent,
  documentType: PlanningKind,
): string[] {
  const raw = content.items[itemKey];
  if (!raw) {
    return [];
  }
  if (
    documentType === PlanningKind.enum.policy &&
    raw.type === PolicyItemType.enum.policy_row
  ) {
    const tableId = stringField(raw, 'table');
    return tableId ? [`- tableId: ${tableId}`] : [];
  }
  if (
    documentType === PlanningKind.enum.flow &&
    raw.type === FlowItemType.enum.flow_step
  ) {
    const flowId = stringField(raw, 'flow');
    return flowId ? [`- flowId: ${flowId}`] : [];
  }
  return [];
}
