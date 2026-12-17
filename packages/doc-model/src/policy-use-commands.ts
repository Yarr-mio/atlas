import { ScreenSpecType } from '@polaris/schema';
import type * as Y from 'yjs';
import { ScreenSpecKey, screenSpecTypeOf } from './screen-spec.ts';
import {
  create,
  liveSpecItem,
  patchItem,
  softDelete,
} from './screen-spec-commands.ts';
import { liveScreenNode, ScreenKey } from './screens-structure.ts';
import { isLive, type ItemMap, itemsOf, textAt } from './structure.ts';

/** 공통 정책을 달 수 있는 곳: 살아 있는 화면 · 요소 또는 기능 명세(SP-6) */
function isPolicyOwner(doc: Y.Doc, id: string): boolean {
  return (
    liveScreenNode(doc, id) !== undefined ||
    liveSpecItem(doc, id, ScreenSpecType.enum.feature_spec) !== undefined
  );
}

export interface PolicyUseInput {
  readonly policyDocument: string;
  readonly policyRow: string;
  /** 지금 행 내용(policyRowSeen). 단 순간을 확인한 것으로 본다 */
  readonly seen: string;
}

function livePolicyUses(doc: Y.Doc, owner: string, row: string): ItemMap[] {
  return [...itemsOf(doc).values()].filter(
    (item) =>
      isLive(item) &&
      screenSpecTypeOf(item) === ScreenSpecType.enum.policy_use &&
      textAt(item, ScreenSpecKey.Owner) === owner &&
      textAt(item, ScreenSpecKey.PolicyRow) === row,
  );
}

/**
 * `정책 추가`(SP-6): 정책 정의표 행을 이 화면 · 요소 · 기능 명세에 참조로 단다. 내용은 복사하지 않고 확인값만 둔다.
 * 달 곳이 살아 있지 않거나 같은 행을 이미 달았으면 null
 */
export function addPolicyUse(
  doc: Y.Doc,
  owner: string,
  input: PolicyUseInput,
  origin?: unknown,
): string | null {
  if (
    !isPolicyOwner(doc, owner) ||
    livePolicyUses(doc, owner, input.policyRow).length > 0
  ) {
    return null;
  }
  return create(
    doc,
    {
      [ScreenKey.Type]: ScreenSpecType.enum.policy_use,
      [ScreenSpecKey.Owner]: owner,
      [ScreenSpecKey.PolicyDocument]: input.policyDocument,
      [ScreenSpecKey.PolicyRow]: input.policyRow,
      [ScreenSpecKey.Seen]: input.seen,
    },
    origin,
  );
}

/** `검토 확인`(SP-9): 그 참조 하나의 확인값만 지금 행 내용으로 바꾼다 */
export function acknowledgePolicyUse(
  doc: Y.Doc,
  id: string,
  seen: string,
  origin?: unknown,
): boolean {
  return patchItem(
    doc,
    liveSpecItem(doc, id, ScreenSpecType.enum.policy_use),
    { [ScreenSpecKey.Seen]: seen },
    origin,
  );
}

/** 공통 정책 참조를 뗀다. 정책 행은 그대로다 */
export function removePolicyUse(
  doc: Y.Doc,
  id: string,
  origin?: unknown,
): boolean {
  return softDelete(
    doc,
    liveSpecItem(doc, id, ScreenSpecType.enum.policy_use),
    origin,
  );
}
