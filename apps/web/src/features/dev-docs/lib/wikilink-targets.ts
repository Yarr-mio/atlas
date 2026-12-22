import {
  COMMON_DEV_DOC_FOLDER,
  DEV_DOC_CATEGORY_LABEL,
  DEV_DOC_RESERVED_NAMES,
  type DevDocTree,
} from '@polaris/schema';
import type { WikilinkTarget } from '@/editors/markdown';

const PATH_SEPARATOR = '/';

export interface WikilinkTargets {
  /** 자동완성 후보 · 살아 있는 링크 판정(공통 문서 → 브랜치 폴더 문서 → 아직 트리에 없는 고정 문서 이름) */
  targets: WikilinkTarget[];
  /** 이름 → dev_doc id(누르면 연다) */
  ids: Map<string, string>;
}

/** 트리에서 위키링크 대상과 경로(I02 `main/Design` · `공통`)를 만든다 */
export function wikilinkTargets(tree: DevDocTree | undefined): WikilinkTargets {
  const ids = new Map<string, string>();
  const targets: WikilinkTarget[] = [];
  const add = (name: string, path: string, id?: string) => {
    if (targets.some((target) => target.name === name)) {
      return;
    }
    targets.push({ name, path });
    if (id !== undefined) {
      ids.set(name, id);
    }
  };
  for (const doc of tree?.common ?? []) {
    add(doc.fileName, COMMON_DEV_DOC_FOLDER, doc.id);
  }
  for (const branch of tree?.branches ?? []) {
    for (const doc of branch.docs) {
      const category = DEV_DOC_CATEGORY_LABEL[doc.category];
      add(doc.fileName, [branch.name, category].join(PATH_SEPARATOR), doc.id);
    }
  }
  for (const name of DEV_DOC_RESERVED_NAMES) {
    add(name, COMMON_DEV_DOC_FOLDER);
  }
  return { targets, ids };
}
