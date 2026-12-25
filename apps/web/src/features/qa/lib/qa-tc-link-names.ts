import {
  type DevDocTree,
  QaTcRowLinkKind,
  type QaTcRowLink,
} from '@polaris/schema';

/** 이름을 찾지 못한 연결에 보일 종류 이름 */
export function linkKindLabel(link: QaTcRowLink): string {
  if (link.kind === QaTcRowLinkKind.planning) {
    return '기획 항목';
  }
  if (link.kind === QaTcRowLinkKind.devDoc) {
    return '개발 문서';
  }
  return '개발 브랜치';
}

/** 연결 대상의 지금 이름, 키는 qaTcRowLinkKey */
export function linkNames(
  targets: { documentId: string; itemKey: string; label: string }[],
  tree: DevDocTree | undefined,
): Map<string, string> {
  const names = new Map<string, string>();
  for (const item of targets) {
    names.set(`${item.documentId}:${item.itemKey}`, item.label);
  }
  for (const doc of tree?.common ?? []) {
    names.set(doc.id, doc.title);
  }
  for (const branch of tree?.branches ?? []) {
    names.set(branch.id, branch.name);
    for (const doc of branch.docs) {
      names.set(doc.id, doc.title);
    }
  }
  return names;
}
