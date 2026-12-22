import { DEV_DOC_CATEGORY_LABEL, type DevDocHead } from '@polaris/schema';

export const NO_REPOSITORY_LABEL = '레포 없음';
/** 상단 바 경로의 공통 문서 칸 */
export const COMMON_CRUMB = '공통 문서';
/** 경로 칸을 한 줄로 이을 때(상단 바 · 위키링크 자동완성) */
export const PATH_SEGMENT_SEPARATOR = ' / ';

/**
 * 상단 바 경로에서 `개발 문서` 뒤에 붙는 칸(D2): `레포 별칭 / 브랜치 폴더 / 카테고리`.
 * 레포가 0~1개면 별칭을 뺀다(D-13). 공통 문서는 `공통 문서` 하나
 */
export function devDocCrumbs(
  head: Pick<DevDocHead, 'branch' | 'category' | 'repository'>,
  split: boolean,
): string[] {
  if (head.branch === null || head.category === null) {
    return [COMMON_CRUMB];
  }
  const location = [head.branch.slug, DEV_DOC_CATEGORY_LABEL[head.category]];
  return split
    ? [head.repository?.alias ?? NO_REPOSITORY_LABEL, ...location]
    : location;
}
