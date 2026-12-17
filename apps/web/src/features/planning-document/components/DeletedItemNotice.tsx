import { Toast } from '@/ui';

export interface DeletedItemNoticeProps {
  onDismiss: () => void;
}

/** 주소로 연 항목이 지워졌을 때(C-6): 문서는 열고 화면 아래 가운데에 안내 */
export function DeletedItemNotice({ onDismiss }: DeletedItemNoticeProps) {
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
      <Toast onDismiss={onDismiss}>삭제된 항목입니다</Toast>
    </div>
  );
}
