import {
  DEV_DOC_TEMPLATES,
  type DevDocCategory,
  TemplateSectionNeed,
} from '@polaris/schema';
import * as Y from 'yjs';
import { codeFenceTracker } from './markdown-fence.ts';
import { markdownH2, markdownHeading } from './markdown-heading.ts';

export {
  diffMarkdownSections,
  type MarkdownSection,
  markdownSections,
} from './markdown-sections.ts';

/** Markdown 개발 문서 한 버전의 본문(D-1): Y.Doc 하나에 Y.Text 하나, frontmatter 없는 Markdown 원문 */
export const MARKDOWN_SHARE = 'markdown';

export function markdownTextOf(doc: Y.Doc): Y.Text {
  return doc.getText(MARKDOWN_SHARE);
}

export function selectMarkdown(doc: Y.Doc): string {
  return markdownTextOf(doc).toJSON();
}

interface HeadingLine {
  title: string;
  /** 그 줄의 시작 위치 */
  offset: number;
}

type TitleOf = (line: string) => string | undefined;
const anyTitle: TitleOf = (line) => markdownHeading(line)?.title;

/** 코드 블록 밖에서 titleOf가 고른 제목 줄들 */
function headingLines(markdown: string, titleOf: TitleOf): HeadingLine[] {
  const headings: HeadingLine[] = [];
  const inCode = codeFenceTracker();
  let offset = 0;
  for (const line of markdown.split('\n')) {
    const title = inCode(line) ? undefined : titleOf(line);
    if (title !== undefined) {
      headings.push({ title, offset });
    }
    offset += line.length + 1;
  }
  return headings;
}

/** 코드 블록 밖의 H2 제목들 */
export function markdownH2Titles(markdown: string): string[] {
  return headingLines(markdown, markdownH2).map((heading) => heading.title);
}

/** 코드 블록 밖의 모든 제목(아무 수준) */
export function markdownHeadingTitles(markdown: string): string[] {
  return headingLines(markdown, anyTitle).map(({ title }) => title);
}

/** `[[문서#제목]]`의 제목(아무 수준)이 시작하는 위치. 없으면 null */
export function markdownHeadingOffset(
  markdown: string,
  title: string,
): number | null {
  return (
    headingLines(markdown, anyTitle).find((heading) => heading.title === title)
      ?.offset ?? null
  );
}

/** 템플릿 필수 절 가운데 본문에 H2로 없는 것(D-4: 경고만 한다) */
export function missingRequiredSections(
  markdown: string,
  category: DevDocCategory,
): string[] {
  const present = new Set(markdownH2Titles(markdown));
  return DEV_DOC_TEMPLATES[category].sections
    .filter(
      (section) =>
        section.need === TemplateSectionNeed.enum.required &&
        !present.has(section.title),
    )
    .map((section) => section.title);
}

/** 새 사람용 문서의 시작 본문: 절마다 H2 + 가이드(HTML 주석, 읽기 화면에 안 보임) */
export function templateMarkdown(category: DevDocCategory): string {
  return DEV_DOC_TEMPLATES[category].sections
    .map(({ title, guide }) =>
      guide === '' ? `## ${title}\n\n` : `## ${title}\n<!-- ${guide} -->\n\n`,
    )
    .join('');
}

/** 본문이 비어 있으면 템플릿으로 채운다. 채웠으면 true */
export function fillMarkdownTemplate(
  doc: Y.Doc,
  category: DevDocCategory,
  origin?: unknown,
): boolean {
  const text = markdownTextOf(doc);
  if (text.length > 0) {
    return false;
  }
  doc.transact(() => text.insert(0, templateMarkdown(category)), origin);
  return true;
}
