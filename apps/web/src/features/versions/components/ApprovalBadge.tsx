import { approvalBadgeText } from '@/features/versions/lib/approval-display';
import { Badge } from '@/ui';

/** 승인 배지(CD-30): `승인 전`(neutral) · `승인됨`(success) */
export function ApprovalBadge({ approved }: { approved: boolean }) {
  return (
    <Badge tone={approved ? 'success' : 'neutral'} dot>
      {approvalBadgeText(approved)}
    </Badge>
  );
}
