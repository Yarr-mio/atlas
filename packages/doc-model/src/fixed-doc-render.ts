import {
  type DocumentContent,
  FIXED_DEV_DOC_NAME,
  type FixedDevDocKind,
  type FixedDocFilter,
  type FixedDocOutlineEntry,
} from '@polaris/schema';
import { apiSpecSections } from './api-spec-markdown.ts';
import { architectureSections } from './architecture-markdown.ts';
import { environmentSections } from './environment-markdown.ts';
import { erdSections } from './erd-markdown.ts';
import {
  anchorComment,
  oneLine,
  type RenderSection,
} from './fixed-doc-markdown.ts';

const SECTIONS: Readonly<
  Record<FixedDevDocKind, (content: DocumentContent) => RenderSection[]>
> = {
  api_spec: apiSpecSections,
  erd: erdSections,
  architecture: architectureSections,
  environment: environmentSections,
};

/** 한 번에 돌려주는 최대 글자 수. 넘으면 목차만 준다(6절) */
export const FIXED_DOC_READ_MAX = 40_000;
const EMPTY_TEXT = '아직 내용이 없습니다.';
const NO_MATCH_TEXT = '조건에 맞는 항목이 없습니다.';
const FILTER_GUIDE: Readonly<Record<FixedDevDocKind, string>> = {
  api_spec: '태그 · 레포',
  erd: '테이블 이름',
  architecture: '레포',
  environment: '레포',
};

/** document_render에 저장하는 AI용 Markdown과 절 목차(글 안 위치) */
export interface FixedDocRender {
  readonly content: string;
  readonly outline: readonly FixedDocOutlineEntry[];
}

const headingOf = (kind: FixedDevDocKind) => `# ${FIXED_DEV_DOC_NAME[kind]}\n`;

function sectionText({ itemKey, name, lines }: RenderSection): string {
  const title =
    itemKey === null
      ? `## ${name}`
      : `## ${oneLine(name)}   ${anchorComment(itemKey)}`;
  return `\n${[title, ...lines.filter((line) => line !== '')].join('\n')}\n`;
}

/** 저장할 문서 JSON → AI용 Markdown(CM-3). 화면에는 보이지 않고 에이전트 읽기만 쓴다 */
export function renderFixedDoc(
  content: DocumentContent,
  kind: FixedDevDocKind,
): FixedDocRender {
  let text = headingOf(kind);
  const outline: FixedDocOutlineEntry[] = [];
  for (const section of SECTIONS[kind](content)) {
    if (section.lines.every((line) => line === '') && !section.itemKey) {
      continue;
    }
    const from = text.length;
    text += sectionText(section);
    outline.push({
      itemKey: section.itemKey,
      name: section.name,
      tags: [...(section.tags ?? [])],
      repoAlias: section.repoAlias ?? null,
      table: section.table ?? null,
      from,
      to: text.length,
    });
  }
  return { content: text, outline };
}

const picks = (
  wanted: readonly string[] | undefined,
  values: readonly string[],
) => wanted === undefined || values.some((value) => wanted.includes(value));

function matches(entry: FixedDocOutlineEntry, filter: FixedDocFilter): boolean {
  return (
    picks(filter.tags, entry.tags) &&
    picks(filter.repos, entry.repoAlias === null ? [] : [entry.repoAlias]) &&
    picks(filter.tables, entry.table === null ? [] : [entry.table])
  );
}

function distinct(label: string, values: readonly (string | null)[]): string[] {
  const names = [...new Set(values.filter((value) => value !== null))].sort();
  return names.length === 0 ? [] : [`${label}: ${names.join(', ')}`];
}

function tableOfContents(
  kind: FixedDevDocKind,
  entries: readonly FixedDocOutlineEntry[],
): string {
  return [
    `${headingOf(kind)}`,
    `전체가 커서 목차만 보냅니다. ${FILTER_GUIDE[kind]} 필터로 다시 읽으세요.`,
    ...distinct(
      '태그',
      entries.flatMap(({ tags }) => tags),
    ),
    ...distinct(
      '레포',
      entries.map(({ repoAlias }) => repoAlias),
    ),
    ...entries.map(({ name, itemKey }) =>
      itemKey === null
        ? `- ${name}`
        : `- ${oneLine(name)} ${anchorComment(itemKey)}`,
    ),
    '',
  ].join('\n');
}

/** 저장된 AI용 Markdown에서 필터에 맞는 절만 고른다(AC-CM-06). 크면 목차만(outlineOnly) */
export function readFixedDocRender(
  kind: FixedDevDocKind,
  { content, outline }: FixedDocRender,
  filter: FixedDocFilter = {},
): { markdown: string; outlineOnly: boolean } {
  if (outline.length === 0) {
    const markdown = `${headingOf(kind)}\n${EMPTY_TEXT}\n`;
    return { markdown, outlineOnly: false };
  }
  const entries = outline.filter((entry) => matches(entry, filter));
  if (entries.length === 0) {
    const markdown = `${headingOf(kind)}\n${NO_MATCH_TEXT}\n`;
    return { markdown, outlineOnly: false };
  }
  const markdown =
    headingOf(kind) +
    entries.map(({ from, to }) => content.slice(from, to)).join('');
  return markdown.length > FIXED_DOC_READ_MAX
    ? { markdown: tableOfContents(kind, entries), outlineOnly: true }
    : { markdown, outlineOnly: false };
}
