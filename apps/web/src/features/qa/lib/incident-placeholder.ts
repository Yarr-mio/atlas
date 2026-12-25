import {
  PrdMarkType,
  PrdNodeType,
  QA_INCIDENT_PLACEHOLDER,
  type QaIncidentNode,
} from '@polaris/schema';
import { isUnfilled } from '@/editors/incident';

/** 아직 입력하지 않은 문단의 회색 안내, 없으면 undefined */
export function blockPlaceholder(node: QaIncidentNode): string | undefined {
  if (node.type !== PrdNodeType.enum.paragraph || !('content' in node)) {
    return undefined;
  }
  const value = node.attrs?.[QA_INCIDENT_PLACEHOLDER];
  const runs = node.content.map((child) =>
    'text' in child
      ? {
          text: child.text,
          strong: child.marks?.[PrdMarkType.enum.strong] !== undefined,
        }
      : { text: null, strong: false },
  );
  return typeof value === 'string' && isUnfilled(runs) ? value : undefined;
}
