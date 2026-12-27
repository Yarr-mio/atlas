import { useReturnFocus } from '@/features/qa/hooks/use-return-focus';
import { undoActionOf } from '@/shared/undo/undo-shortcut';
import { Dialog, type DialogProps } from '@/ui';

/** 창에서 누른 실행 취소 키를 뒤의 TC 시트에 전하지 않는 창 */
export function QaDialog(props: DialogProps) {
  useReturnFocus(props.open);
  return (
    <div
      role="presentation"
      className="contents"
      onKeyDown={(event) => {
        if (undoActionOf(event.nativeEvent) !== null) {
          event.stopPropagation();
        }
      }}
    >
      <Dialog {...props} />
    </div>
  );
}
