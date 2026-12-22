import {
  COMMON_DEV_DOC_FOLDER,
  DEV_DOC_CATEGORY_LABEL,
  type DevDocHead,
} from '@polaris/schema';

export const NO_REPOSITORY_LABEL = '레포 없음';

/**
 * 화면 경로 칸(IA 상단 바 · 문서 머리): 레포가 2개 이상이면 별칭이 앞에 붙는다.
 * `FE / feat-21-chat-api / Plan / 2026-11-24-저장-목록-계획`. 공통 문서는 레포와 관계없이 `공통 / <파일명>`
 */
export function devDocPathSegments(
  head: Pick<DevDocHead, 'branch' | 'category' | 'fileName' | 'repository'>,
  split: boolean,
): string[] {
  if (head.branch === null || head.category === null) {
    return [COMMON_DEV_DOC_FOLDER, head.fileName];
  }
  const location = [
    head.branch.slug,
    DEV_DOC_CATEGORY_LABEL[head.category],
    head.fileName,
  ];
  if (!split) {
    return location;
  }
  return [head.repository?.alias ?? NO_REPOSITORY_LABEL, ...location];
}
