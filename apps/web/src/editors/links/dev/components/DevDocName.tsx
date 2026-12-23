import { X } from 'lucide-react';
import { FollowLink } from '@/editors/links/components/FollowLink';
import {
  type DevDocRowView,
  DevDocRowState,
} from '@/editors/links/dev/lib/dev-doc-rows';
import {
  DELETED_DOC_LABEL,
  statusBadge,
} from '@/editors/links/dev/lib/status-chips';
import { Badge, IconButton } from '@/ui';

const LOADING_DOC_LABEL = '불러오는 중인 개발 문서';

function LiveName({ row }: { row: DevDocRowView }) {
  const { label, tone } = statusBadge(row.status);
  return (
    <>
      <span className="flex items-start gap-2">
        <FollowLink
          destination={{ devDocId: row.devDocId }}
          className="min-w-0 text-body-sm break-words text-text hover:underline"
        >
          {row.title}
        </FollowLink>
        <Badge tone={tone}>{label}</Badge>
      </span>
      {row.path !== '' && (
        <span className="text-caption break-all text-text-tertiary">
          {row.path}
        </span>
      )}
    </>
  );
}

function GoneName({ title }: { title: string }) {
  return (
    <>
      <span className="text-body-sm text-text-tertiary">
        {DELETED_DOC_LABEL}
      </span>
      {title !== '' && (
        <span className="text-caption text-text-tertiary">{title}</span>
      )}
    </>
  );
}

/** × 이름에 쓸 문서 이름. 지운 문서는 제목이 남지 않았을 수 있다 */
function spokenName({ state, title }: DevDocRowView): string {
  if (state === DevDocRowState.Loading) {
    return LOADING_DOC_LABEL;
  }
  return title || DELETED_DOC_LABEL;
}

export interface DevDocNameProps {
  row: DevDocRowView;
  /** 없으면(읽기 전용) ×를 두지 않는다 */
  onUnlink?: () => void;
}

/** 이은 개발 문서(CD-3): 제목 · 상태 칩, 아래 경로, 오른쪽 ×. 누르면 그 문서로 간다. 지운 문서는 "대상 삭제됨" */
export function DevDocName({ row, onUnlink }: DevDocNameProps) {
  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        {row.state === DevDocRowState.Live && <LiveName row={row} />}
        {row.state === DevDocRowState.Deleted && <GoneName title={row.title} />}
        {row.state === DevDocRowState.Loading && (
          <span className="text-body-sm text-text-tertiary">불러오는 중</span>
        )}
      </div>
      {onUnlink && (
        <IconButton
          label={`${spokenName(row)} 연결 해제`}
          icon={<X aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={onUnlink}
        />
      )}
    </>
  );
}
