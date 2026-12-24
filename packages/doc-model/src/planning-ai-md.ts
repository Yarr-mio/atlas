import {
  type AnchorKind,
  type DocLink,
  type DocumentContent,
  PLANNING_KIND_LABEL,
  PlanningKind,
  PRD_INFO_FIELDS,
  PRD_INFO_LABELS,
  PRD_SECTION_KEYS,
} from '@polaris/schema';
import { anchorComment, oneLine } from './fixed-doc-markdown.ts';
import {
  compareCodePoint,
  itemStructureLines,
  structureSummarySection,
} from './planning-ai-md-structure.ts';
import {
  fieldLabel,
  fieldText,
  isShownField,
} from './version-compare-fields.ts';
import {
  type CompareItem,
  versionCompareItems,
} from './version-compare-items.ts';

const EMPTY_TEXT = '아직 내용이 없습니다.';
const SKIP_DETAIL_FIELDS: ReadonlySet<string> = new Set(['title', 'code']);

export interface PlanningAiMdSection {
  readonly itemKey: string;
  readonly anchorKind: AnchorKind;
  readonly label: string;
  readonly code: string | null;
  readonly markdown: string;
}

export interface PlanningAiMdRender {
  readonly markdown: string;
  readonly sections: readonly PlanningAiMdSection[];
}

function headingOf(documentType: PlanningKind): string {
  return `# ${PLANNING_KIND_LABEL[documentType]}\n`;
}

function prdInfoSection(content: DocumentContent): string | null {
  const info = content.prd?.info;
  if (!info) {
    return null;
  }
  const lines = PRD_INFO_FIELDS.flatMap((field) => {
    const value = info[field]?.trim();
    return value ? [`- ${PRD_INFO_LABELS[field]}: ${oneLine(value)}`] : [];
  });
  if (lines.length === 0) {
    return null;
  }
  return `\n## 문서 정보\n${lines.join('\n')}\n`;
}

function prdSectionOrder(content: DocumentContent, item: CompareItem): number {
  const sectionKey = content.prd?.sections[item.itemKey]?.key;
  if (!sectionKey) {
    return PRD_SECTION_KEYS.length;
  }
  const idx = PRD_SECTION_KEYS.indexOf(sectionKey);
  return idx === -1 ? PRD_SECTION_KEYS.length : idx;
}

function sortItems(
  items: readonly CompareItem[],
  content: DocumentContent,
  documentType: PlanningKind,
): CompareItem[] {
  return [...items].sort((a, b) => {
    if (documentType === PlanningKind.enum.prd) {
      const orderDiff =
        prdSectionOrder(content, a) - prdSectionOrder(content, b);
      if (orderDiff !== 0) {
        return orderDiff;
      }
    }
    return (
      compareCodePoint(a.pos, b.pos) || compareCodePoint(a.itemKey, b.itemKey)
    );
  });
}

function formatField(label: string, text: string): string {
  if (!text.includes('\n')) {
    return `- ${label}: ${text}`;
  }
  const indented = text
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
  return `- ${label}:\n${indented}`;
}

function fieldLines(
  item: CompareItem,
  content: DocumentContent,
  documentType: PlanningKind,
): string[] {
  return Object.entries(item.fields).flatMap(([key, value]) => {
    if (!isShownField(key) || SKIP_DETAIL_FIELDS.has(key)) {
      return [];
    }
    const text = fieldText(value);
    if (text === null) {
      return [];
    }
    return [formatField(fieldLabel(key, documentType, [content]), text)];
  });
}

function linkLines(links: readonly DocLink[], itemKey: string): string[] {
  return links
    .filter((link) => link.source === itemKey)
    .map(
      (link) =>
        `- link (${link.kind}): ${link.targetDocument}#${link.targetItem}`,
    );
}

function renderItemSection(
  item: CompareItem,
  content: DocumentContent,
  documentType: PlanningKind,
  allLinks: readonly DocLink[],
): PlanningAiMdSection {
  const titleText = oneLine(item.label || item.itemKey);
  const codePrefix = item.code ? `[${oneLine(item.code)}] ` : '';
  const heading = `## ${codePrefix}${titleText}   ${anchorComment(item.itemKey)}`;
  const lines = [
    heading,
    `- kind: ${item.kind}`,
    ...itemStructureLines(item.itemKey, content, documentType),
    ...fieldLines(item, content, documentType),
    ...linkLines(allLinks, item.itemKey),
  ];
  return {
    itemKey: item.itemKey,
    anchorKind: item.kind,
    label: item.label,
    code: item.code,
    markdown: `\n${lines.join('\n')}\n`,
  };
}

/** 기획 문서 JSON → AI용 Markdown + anchor 주석(W14-03 read_document용) */
export function renderPlanningAiMd(
  content: DocumentContent,
  documentType: PlanningKind,
): PlanningAiMdRender {
  const header = headingOf(documentType);
  const info =
    documentType === PlanningKind.enum.prd ? prdInfoSection(content) : null;
  const structure = structureSummarySection(content, documentType);
  const active = [
    ...versionCompareItems(content, documentType).values(),
  ].filter((item) => !item.deleted);
  const sorted = sortItems(active, content, documentType);
  const allLinks = Object.values(content.links);
  const sections = sorted.map((item) =>
    renderItemSection(item, content, documentType, allLinks),
  );
  if (info === null && structure === null && sections.length === 0) {
    return {
      markdown: `${header}\n${EMPTY_TEXT}\n`,
      sections: [],
    };
  }
  const body = sections.map((section) => section.markdown).join('');
  return {
    markdown: `${header}${info ?? ''}${structure ?? ''}${body}`,
    sections,
  };
}
