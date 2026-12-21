import { COMMENT_TARGET_LABEL_MAX } from '@polaris/schema';

const SEPARATOR = ' · ';

/** 개발 문서 글 범위 대화의 대상 이름(W10 결정 3+와 같은 규칙): 문서 이름 · 가까운 H2 */
export function textTargetLabel(title: string, heading: string | null): string {
  const label = heading ? `${title}${SEPARATOR}${heading}` : title;
  return label.slice(0, COMMENT_TARGET_LABEL_MAX);
}
