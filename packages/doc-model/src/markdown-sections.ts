import {
  PREAMBLE_SECTION_TITLE,
  type SectionChange,
  SectionChangeKind,
} from '@polaris/schema';

const H2_PATTERN = /^##[ \t]+(.+?)[ \t]*#*[ \t]*$/;
const FENCE_PATTERN = /^[ \t]{0,3}(`{3,}|~{3,})/;
const LINE_BREAK = /\r?\n/;

/** H2 하나에서 다음 H2 앞까지. heading이 false면 첫 H2 앞부분이다 */
export interface MarkdownSection {
  title: string;
  heading: boolean;
  body: string;
}

/** 코드 블록을 지나며 줄마다 H2 제목(아니면 undefined)을 알려 준다 */
function h2Scanner(): (line: string) => string | undefined {
  let fence: string | null = null;
  return (line) => {
    const marker = FENCE_PATTERN.exec(line)?.[1];
    if (marker !== undefined) {
      if (fence === null) {
        fence = marker;
      } else if (marker[0] === fence[0] && marker.length >= fence.length) {
        fence = null;
      }
      return undefined;
    }
    return fence === null ? H2_PATTERN.exec(line)?.[1] : undefined;
  };
}

/** 코드 블록 밖 H2로 나눈 절(L2 바뀐 절 단위). 비어 있는 머리말은 넣지 않는다 */
export function markdownSections(markdown: string): MarkdownSection[] {
  const scan = h2Scanner();
  const sections: MarkdownSection[] = [];
  let current: { title: string; heading: boolean; lines: string[] } = {
    title: PREAMBLE_SECTION_TITLE,
    heading: false,
    lines: [],
  };
  const close = () => {
    const body = current.lines.join('\n');
    if (current.heading || body.trim() !== '') {
      sections.push({ title: current.title, heading: current.heading, body });
    }
  };
  for (const line of markdown.split(LINE_BREAK)) {
    const title = scan(line);
    if (title === undefined) {
      current.lines.push(line);
      continue;
    }
    close();
    current = { title, heading: true, lines: [line] };
  }
  close();
  return sections;
}

/** 같은 제목이 여러 번 나오면 몇 번째인지로 가른다 */
function keyedBodies(markdown: string): Map<string, MarkdownSection> {
  const seen = new Map<string, number>();
  const keyed = new Map<string, MarkdownSection>();
  for (const section of markdownSections(markdown)) {
    const nth = seen.get(section.title) ?? 0;
    seen.set(section.title, nth + 1);
    keyed.set(`${section.heading ? '#' : ''}${section.title}\n${nth}`, section);
  }
  return keyed;
}

/**
 * 직전 저장과 이번 저장의 바뀐 절(D-12): 제목이 새로 생기면 추가, 사라지면 삭제, 내용이 다르면 변경.
 * 제목을 바꾸면 삭제 + 추가로 본다. 끝 공백 차이는 변경으로 치지 않는다
 */
export function diffMarkdownSections(
  previous: string,
  next: string,
): SectionChange[] {
  const before = keyedBodies(previous);
  const after = keyedBodies(next);
  const changes: SectionChange[] = [];
  for (const [key, section] of after) {
    const old = before.get(key);
    if (old === undefined) {
      changes.push({
        title: section.title,
        kind: SectionChangeKind.enum.added,
      });
    } else if (old.body.trimEnd() !== section.body.trimEnd()) {
      changes.push({
        title: section.title,
        kind: SectionChangeKind.enum.updated,
      });
    }
  }
  for (const [key, section] of before) {
    if (!after.has(key)) {
      changes.push({
        title: section.title,
        kind: SectionChangeKind.enum.deleted,
      });
    }
  }
  return changes;
}
