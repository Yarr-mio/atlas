import {
  policyRowChanges,
  type PolicyRowChange,
  policyRowState,
  type PolicyUseView,
} from '@polaris/doc-model';
import { PlanningKind } from '@polaris/schema';
import { X } from 'lucide-react';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import type { PolicySource } from '@/editors/design-canvas/panel/linked-spec/hooks/policy-source-context';
import { usePolicyWriter } from '@/editors/design-canvas/panel/linked-spec/hooks/use-policy-writer';
import {
  EMPTY_CELL,
  policyName,
  REMOVED_COLUMN,
} from '@/editors/design-canvas/panel/linked-spec/lib/policy-labels';
import { FollowLink } from '@/editors/links';
import { useDocSelector } from '@/shared/collab';
import { Badge, Button, IconButton } from '@/ui';

const DELETED = '삭제된 정책';
const LOADING = '불러오는 중';

function ChangeList({ changes }: { changes: readonly PolicyRowChange[] }) {
  return (
    <dl aria-label="변경 전후" className="flex flex-col gap-1 text-caption">
      {changes.map((change) => (
        <div key={change.columnId} className="flex flex-col">
          <dt className="text-text-secondary">
            {change.title ?? REMOVED_COLUMN}
          </dt>
          <dd className="text-text-tertiary line-through">
            {change.before || EMPTY_CELL}
          </dd>
          <dd className="text-text">{change.after || EMPTY_CELL}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface PolicyUseItemProps {
  use: PolicyUseView;
  source: PolicySource;
}

/**
 * 공통 정책 참조 한 줄(SP-6 · SP-9): "코드 · 정책명"(누르면 정책 정의표의 그 행으로) · ×. 원본 행이 확인한 뒤
 * 바뀌었으면 "변경 확인 필요" 배지 · 변경 전후 · `검토 확인`(이 참조만)
 */
export function PolicyUseItem({ use, source }: PolicyUseItemProps) {
  const writer = usePolicyWriter(source);
  const select = useCallback(
    (doc: Y.Doc) => policyRowState(doc, use.policyRow),
    [use.policyRow],
  );
  const row = useDocSelector(source.doc, select);
  const changes = row ? policyRowChanges(use.seen, row) : [];
  const name = row ? policyName(row) : source.synced ? DELETED : LOADING;
  return (
    <li
      aria-label={`공통 정책 ${name}`}
      className="flex flex-col gap-1 rounded-control border border-border-subtle p-2"
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          {row ? (
            <FollowLink
              destination={{
                documentKind: PlanningKind.enum.policy,
                itemKey: use.policyRow,
              }}
              className="text-body-sm text-text hover:underline"
            >
              {name}
            </FollowLink>
          ) : (
            <span className="text-body-sm text-text-tertiary">{name}</span>
          )}
          {changes.length > 0 && <Badge tone="warning">변경 확인 필요</Badge>}
        </div>
        <IconButton
          label={`${name} 정책 연결 해제`}
          icon={<X aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => writer.remove(use.id)}
        />
      </div>
      {row && changes.length > 0 && (
        <>
          <ChangeList changes={changes} />
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            onClick={() => writer.acknowledge(use.id, row)}
          >
            검토 확인
          </Button>
        </>
      )}
    </li>
  );
}
