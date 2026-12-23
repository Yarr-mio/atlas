import {
  commonDevDocPath,
  devDocPath,
  type DevDocStatus,
  type DevDocTree,
} from '@polaris/schema';

/** 이을 수 있는 개발 문서 하나 */
export interface DevDocOption {
  readonly id: string;
  readonly title: string;
  readonly path: string;
  readonly status: DevDocStatus | null;
}

/** 개발 문서 트리를 한 줄로 편다: 공통 문서 → 브랜치 폴더 문서(트리 순서) */
export function devDocOptions(tree: DevDocTree): DevDocOption[] {
  return [
    ...tree.common.map(({ id, title, fileName, status }) => ({
      id,
      title,
      status,
      path: commonDevDocPath(fileName),
    })),
    ...tree.branches.flatMap(({ slug, docs }) =>
      docs.map(({ id, title, fileName, category, status }) => ({
        id,
        title,
        status,
        path: devDocPath({ branchSlug: slug, category, fileName }),
      })),
    ),
  ];
}

/** 제목이나 경로에 검색어가 든 문서(영문 대소문자는 가리지 않는다) */
export function matchDevDocs(
  options: readonly DevDocOption[],
  q: string,
): DevDocOption[] {
  const needle = q.trim().toLowerCase();
  return options.filter(({ title, path }) =>
    `${title}\n${path}`.toLowerCase().includes(needle),
  );
}
