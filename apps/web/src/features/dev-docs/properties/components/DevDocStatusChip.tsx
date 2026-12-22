import { DEV_DOC_STATUS_LABEL } from '@/features/dev-docs/lib/status';
import { useDevDocProperties } from '@/features/dev-docs/properties/hooks/use-dev-doc-properties';
import { Badge } from '@/ui';

export interface DevDocStatusChipProps {
  ws: string;
  projectKey: string;
  devDocId: string;
}

/** 문서 머리 제목 옆 상태 칩(D1). 상태가 없거나 상태를 쓰지 않는 문서면 그리지 않는다 */
export function DevDocStatusChip(target: DevDocStatusChipProps) {
  const { data: properties } = useDevDocProperties(target);
  const status = properties?.statusApplies ? properties.status : null;
  return status ? (
    <Badge tone="info" dot aria-label={`상태 ${DEV_DOC_STATUS_LABEL[status]}`}>
      {DEV_DOC_STATUS_LABEL[status]}
    </Badge>
  ) : null;
}
