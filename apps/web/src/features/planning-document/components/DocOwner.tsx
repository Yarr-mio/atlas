import { useParams } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { OwnerPill } from '@/features/planning-document/components/OwnerPill';
import { usePlanningOwner } from '@/features/project';
import { errorMessage } from '@/shared/api-client';
import { Toast } from '@/ui';

const PICKER_LABEL = '기획 담당 고르기';
const CHANGE_FAILED = '기획 담당을 바꾸지 못했습니다';

/** 팀원 고르기는 편집기와 함께 나중에 받는 묶음에 있다 */
const OwnerPicker = lazy(async () => {
  const { OwnerPicker } = await import('@/editors/links/panel');
  return { default: OwnerPicker };
});

/** 문서 머리의 기획 담당(C-4 · CD-2): 누르면 개발 담당과 같은 팀원 고르기(C01-1)로 바꾼다. 받기 전에는 비워 둔다 */
export function DocOwner({ documentId }: { documentId: string }) {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const { owner, change, failure, dismiss } = usePlanningOwner(
    ws,
    projectKey,
    documentId,
  );
  return (
    <>
      {owner !== undefined && (
        <Suspense fallback={<OwnerPill owner={owner} disabled />}>
          <OwnerPicker
            ws={ws}
            label={PICKER_LABEL}
            assignee={owner}
            required
            onPick={(picked) => {
              if (picked && picked.id !== owner?.id) {
                change(picked);
              }
            }}
            trigger={(props) => <OwnerPill owner={owner} {...props} />}
          />
        </Suspense>
      )}
      {failure &&
        createPortal(
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
            <Toast tone="danger" onDismiss={dismiss}>
              {errorMessage(failure, CHANGE_FAILED)}
            </Toast>
          </div>,
          document.body,
        )}
    </>
  );
}
