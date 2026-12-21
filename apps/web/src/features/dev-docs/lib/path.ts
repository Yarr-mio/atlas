import {
  DEV_DOC_CATEGORY_LABEL,
  type DevDocCategory,
  type DevDocHead,
  devDocBaseFileName,
  devDocDate,
} from '@polaris/schema';

export const NO_REPOSITORY_LABEL = '레포 없음';

/**
 * 화면 경로 칸(IA 상단 바 · 문서 머리): 레포가 2개 이상이면 별칭이 앞에 붙는다.
 * `FE / feat-21-chat-api / Plan / 2026-11-24-저장-목록-계획`
 */
export function devDocPathSegments(
  head: Pick<DevDocHead, 'branch' | 'category' | 'fileName' | 'repository'>,
  split: boolean,
): string[] {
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

export interface FileNamePreviewInput {
  repositoryAlias: string | null;
  branchSlug: string;
  category: DevDocCategory;
  title: string;
  now: Date;
}

/** 새 문서 창의 파일명 미리보기. 같은 이름이 있으면 서버가 `-2` · `-3`을 붙인다 */
export function fileNamePreview({
  repositoryAlias,
  branchSlug,
  category,
  title,
  now,
}: FileNamePreviewInput): string {
  const segments = [
    branchSlug,
    DEV_DOC_CATEGORY_LABEL[category],
    devDocBaseFileName(devDocDate(now), title),
  ];
  return (
    repositoryAlias === null ? segments : [repositoryAlias, ...segments]
  ).join(' / ');
}
