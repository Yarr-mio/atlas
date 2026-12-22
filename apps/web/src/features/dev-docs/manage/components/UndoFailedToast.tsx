import { useNavigate } from '@tanstack/react-router';
import type { DevDocsParams } from '@/features/dev-docs/lib/links';
import { Toast } from '@/ui';

const FAILED = '되돌리지 못했습니다. 휴지통에서 되살릴 수 있습니다.';

export interface UndoFailedToastProps extends DevDocsParams {
  open: boolean;
  onDismiss: () => void;
}

/** 되돌리기가 실패했을 때(I03): 실패를 알리고 휴지통 화면으로 가는 길을 준다. 닫을 때까지 남는다 */
export function UndoFailedToast({
  ws,
  projectKey,
  open,
  onDismiss,
}: UndoFailedToastProps) {
  const navigate = useNavigate();
  if (!open) {
    return null;
  }
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
      <Toast
        tone="danger"
        action={{
          label: '휴지통 열기',
          onAction: () => {
            onDismiss();
            void navigate({
              to: '/w/$ws/p/$projectKey/trash',
              params: { ws, projectKey },
            });
          },
        }}
        onDismiss={onDismiss}
      >
        {FAILED}
      </Toast>
    </div>
  );
}
