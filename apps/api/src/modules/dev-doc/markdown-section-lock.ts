import { sha256Hex } from '@/common/crypto/token.ts';
import { markdownSectionRanges } from '@/modules/dev-doc/markdown-section-range.ts';

export interface DevDocSectionSummary {
  index: number;
  title: string;
  heading: boolean;
  /** 본문에서 절이 시작하는 글자 위치. read_dev_doc의 offset으로 보내면 이 절부터 읽는다 */
  offset: number;
  /** edit_dev_doc의 expectedSectionHash로 보내면 이 절만 잠근다. 받는 쪽이 본문을 모르는 절에는 없다 */
  sectionHash?: string;
}

/** 절 본문 해시. 끝 공백은 변경으로 치지 않는다 */
export function markdownSectionHash(body: string): string {
  return sha256Hex(body.trimEnd());
}

/**
 * 섹션 목차. known은 받는 쪽이 본문을 아는 구간이고, 그 안에 온전히 든 절에만 해시를 준다.
 * 읽지 않은 절의 해시를 주면 사람이 고친 내용을 모른 채 잠금을 통과한다(#439)
 */
export function summarizeSections(
  markdown: string,
  known: { start: number; end: number } = { start: 0, end: markdown.length },
): DevDocSectionSummary[] {
  return markdownSectionRanges(markdown).map((section, index) => {
    const { title, heading, start, bodyEnd } = section;
    const contentEnd = markdown.slice(0, bodyEnd).trimEnd().length;
    const lockable = heading && start >= known.start && contentEnd <= known.end;
    return {
      index,
      title,
      heading,
      offset: start,
      ...(lockable && { sectionHash: markdownSectionHash(section.body) }),
    };
  });
}
