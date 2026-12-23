import {
  DEV_DOC_RESERVED_NAMES,
  type DevDocTree,
  showsRepositorySplit,
  type WikilinkNames,
} from '@polaris/schema';
import type { WikilinkTarget } from '@/editors/markdown';
import {
  COMMON_CRUMB,
  devDocCrumbs,
  PATH_SEGMENT_SEPARATOR,
} from '@/features/dev-docs/lib/path';

export interface WikilinkTargets {
  /** 자동완성 후보 · 살아 있는 링크 판정(공통 문서 → 브랜치 폴더 문서 → 아직 트리에 없는 고정 문서 이름) */
  targets: WikilinkTarget[];
  /** 이름 → dev_doc id(누르면 연다) */
  ids: Map<string, string>;
}

const EMPTY_TREE: DevDocTree = { common: [], repositories: [], branches: [] };

/**
 * 트리에서 위키링크 대상과 경로를 만든다. 경로는 상단 바 경로(devDocCrumbs)와 같은 표기
 * (레포 2개 이상이면 별칭, 폴더는 slug: `BE / feat-21-chat-api / Design` · `공통 문서`)
 * 고정 문서에는 `#` 뒤에 쓸 수 있는 이름을 붙인다. 이름을 못 불러왔으면 붙이지 않는다(끊김으로 판정하지 않음)
 */
export function wikilinkTargets(
  tree: DevDocTree | undefined,
  names: WikilinkNames | undefined,
): WikilinkTargets {
  const { common, branches, repositories } = tree ?? EMPTY_TREE;
  const ids = new Map<string, string>();
  const items = new Map(
    names?.docs.map((doc) => [doc.fileName, new Set(doc.names)]),
  );
  const added = new Set<string>();
  const targets: WikilinkTarget[] = [];
  const split = showsRepositorySplit(repositories.length);
  const add = (name: string, path: string, id?: string) => {
    if (added.has(name)) {
      return;
    }
    added.add(name);
    const own = items.get(name);
    targets.push(own ? { name, path, items: own } : { name, path });
    if (id !== undefined) {
      ids.set(name, id);
    }
  };
  for (const doc of common) {
    add(doc.fileName, COMMON_CRUMB, doc.id);
  }
  for (const branch of branches) {
    for (const doc of branch.docs) {
      const crumbs = devDocCrumbs(
        { branch, category: doc.category, repository: branch.repository },
        split,
      );
      add(doc.fileName, crumbs.join(PATH_SEGMENT_SEPARATOR), doc.id);
    }
  }
  for (const name of DEV_DOC_RESERVED_NAMES) {
    add(name, COMMON_CRUMB);
  }
  return { targets, ids };
}
