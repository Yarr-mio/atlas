import { markdownSections } from '@polaris/doc-model';
import { sha256Hex } from '@/common/crypto/token.ts';

export interface DevDocSectionSummary {
  index: number;
  title: string;
  heading: boolean;
  /** edit_dev_doc의 expectedSectionHash로 보내면 이 절만 잠근다 */
  sectionHash: string;
}

/** 절 본문 해시. 다른 절을 고칠 때 정리되는 끝 공백은 변경으로 치지 않는다 */
export function markdownSectionHash(body: string): string {
  return sha256Hex(body.trimEnd());
}

export function summarizeSections(markdown: string): DevDocSectionSummary[] {
  return markdownSections(markdown).map((section, index) => ({
    index,
    title: section.title,
    heading: section.heading,
    sectionHash: markdownSectionHash(section.body),
  }));
}
