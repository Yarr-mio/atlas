import {
  type PrdNode,
  PrdNodeType,
  QA_INCIDENT_PLACEHOLDER,
} from '@polaris/schema';

/** 굵은 이름표를 뺀 입력 글자가 있는지 */
function filled(nodes: readonly PrdNode[]): boolean {
  return nodes.some((node) => {
    if ('text' in node) {
      return node.marks?.strong === undefined && node.text.trim() !== '';
    }
    return true;
  });
}

/** 아직 입력하지 않은 문단의 회색 안내, 없으면 undefined */
export function blockPlaceholder(node: PrdNode): string | undefined {
  if (node.type !== PrdNodeType.enum.paragraph || !('content' in node)) {
    return undefined;
  }
  const value = node.attrs?.[QA_INCIDENT_PLACEHOLDER];
  return typeof value === 'string' && !filled(node.content) ? value : undefined;
}
