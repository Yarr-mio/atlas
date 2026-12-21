import {
  DEV_DOC_TEMPLATES,
  type DevDocTemplateCategory,
  TemplateSectionNeed,
} from '@polaris/schema';
import * as Y from 'yjs';

/** Markdown 개발 문서 한 버전의 본문(D-1): Y.Doc 하나에 Y.Text 하나, frontmatter 없는 Markdown 원문 */
export const MARKDOWN_SHARE = 'markdown';

const H2_PATTERN = /^##[ \t]+(.+?)[ \t]*#*[ \t]*$/;
const FENCE_PATTERN = /^[ \t]{0,3}(`{3,}|~{3,})/;
const LINE_BREAK = /\r?\n/;

export function markdownTextOf(doc: Y.Doc): Y.Text {
  return doc.getText(MARKDOWN_SHARE);
}

export function selectMarkdown(doc: Y.Doc): string {
  return markdownTextOf(doc).toJSON();
}

/** 코드 블록 밖의 H2 제목들 */
export function markdownH2Titles(markdown: string): string[] {
  const titles: string[] = [];
  let fence: string | null = null;
  for (const line of markdown.split(LINE_BREAK)) {
    const marker = FENCE_PATTERN.exec(line)?.[1];
    if (marker !== undefined) {
      if (fence === null) {
        fence = marker;
      } else if (marker[0] === fence[0] && marker.length >= fence.length) {
        fence = null;
      }
      continue;
    }
    const title = fence === null ? H2_PATTERN.exec(line)?.[1] : undefined;
    if (title !== undefined) {
      titles.push(title);
    }
  }
  return titles;
}

/** 템플릿 필수 절 가운데 본문에 H2로 없는 것(D-4: 경고만 한다) */
export function missingRequiredSections(
  markdown: string,
  category: DevDocTemplateCategory,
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
export function templateMarkdown(category: DevDocTemplateCategory): string {
  return DEV_DOC_TEMPLATES[category].sections
    .map(({ title, guide }) =>
      guide === '' ? `## ${title}\n\n` : `## ${title}\n<!-- ${guide} -->\n\n`,
    )
    .join('');
}

/** 본문이 비어 있으면 템플릿으로 채운다. 채웠으면 true */
export function fillMarkdownTemplate(
  doc: Y.Doc,
  category: DevDocTemplateCategory,
  origin?: unknown,
): boolean {
  const text = markdownTextOf(doc);
  if (text.length > 0) {
    return false;
  }
  doc.transact(() => text.insert(0, templateMarkdown(category)), origin);
  return true;
}
