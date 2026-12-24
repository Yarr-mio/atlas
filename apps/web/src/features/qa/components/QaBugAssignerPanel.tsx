import {
  QaBugHoldAction,
  type QaBugHoldProps,
} from '@/features/qa/components/QaBugHoldAction';
import { bugHoldKind, QA_BUG_HOLD } from '@/features/qa/lib/bug-work';

/** 담당 지정 전의 보류와 다시 열기, 지정한 뒤에는 속성 머리에 표시 */
export function QaBugAssignerPanel(props: QaBugHoldProps) {
  const { item, userId } = props;
  const kind = bugHoldKind({
    status: item.status,
    userId,
    assignerId: item.assignedBy?.userId ?? null,
  });
  if (item.assignee || kind === QA_BUG_HOLD.none) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <h2 className="text-body-sm font-semibold text-text">담당 지정 전</h2>
      <QaBugHoldAction {...props} button={{ className: 'w-full' }} />
    </section>
  );
}
