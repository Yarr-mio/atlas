import type { ContractReview } from '@polaris/schema';
import { X } from 'lucide-react';
import { FollowLink } from '@/editors/links/components/FollowLink';
import { ContractBadge } from '@/editors/links/dev/components/ContractBadge';
import type { ContractRowView } from '@/editors/links/dev/lib/contract-rows';
import { DELETED_DOC_LABEL } from '@/editors/links/dev/lib/status-chips';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { useAcknowledgeReview } from '@/editors/links/hooks/use-link-reviews';
import { Button, IconButton } from '@/ui';

const SEPARATOR = ' · ';

/** "API 명세 · 담당 민석, 지수" */
function sourceNote({ docTitle, owners }: ContractRowView): string {
  return owners.length === 0
    ? docTitle
    : [docTitle, `담당 ${owners.join(', ')}`].join(SEPARATOR);
}

function AcknowledgeButton({
  scope,
  review,
}: {
  scope: LinkScope;
  review: ContractReview;
}) {
  const { acknowledge, pending } = useAcknowledgeReview(scope);
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={pending !== null}
      aria-label={`${review.changed.label} 바뀜 확인함`}
      onClick={() => acknowledge(review)}
    >
      확인함
    </Button>
  );
}

function LiveName({ scope, row }: { scope: LinkScope; row: ContractRowView }) {
  const { name, devDocId, review } = row;
  return (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <FollowLink
          destination={{ devDocId, heading: name }}
          className="min-w-0 text-body-sm break-all text-text hover:underline"
        >
          {name}
        </FollowLink>
        {review && <ContractBadge kind={review.changed.kind} />}
      </span>
      <span className="text-caption text-text-tertiary">{sourceNote(row)}</span>
      {review && !scope.readOnly && (
        <AcknowledgeButton scope={scope} review={review} />
      )}
    </>
  );
}

function GoneName({ name }: { name: string }) {
  return (
    <>
      <span className="text-body-sm text-text-tertiary">
        {DELETED_DOC_LABEL}
      </span>
      {name !== '' && (
        <span className="text-caption text-text-tertiary">{name}</span>
      )}
    </>
  );
}

export interface ContractNameProps {
  scope: LinkScope;
  row: ContractRowView;
  /** 없으면(읽기 전용) ×를 두지 않는다 */
  onUnlink?: () => void;
}

/**
 * 이은 엔드포인트 · 테이블(CD-8): `POST /saves` · 배지, 아래 공통 문서 · 담당, 오른쪽 ×. 누르면 그 문서의 그 항목으로 간다.
 * 계약이 바뀌었으면 배지와 `확인함`(CD-9), 지운 항목은 "대상 삭제됨"
 */
export function ContractName({ scope, row, onUnlink }: ContractNameProps) {
  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        {row.deleted ? (
          <GoneName name={row.name} />
        ) : (
          <LiveName scope={scope} row={row} />
        )}
      </div>
      {onUnlink && (
        <IconButton
          label={`${row.name || DELETED_DOC_LABEL} 연결 해제`}
          icon={<X aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={onUnlink}
        />
      )}
    </>
  );
}
