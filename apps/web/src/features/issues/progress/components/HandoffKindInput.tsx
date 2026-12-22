import { type ReactNode, useState } from 'react';
import { HandoffDialog } from '@/features/issues/progress/components/HandoffDialog';
import type { IssueTarget } from '@/features/issues/lib/links';
import { Button } from '@/ui';

export interface HandoffKindInputProps {
  issue: IssueTarget;
  kindPicker: ReactNode;
}

/** 입력칸의 인계: 고르면 인계 창(E05)이 바로 열리고, 닫은 뒤에는 `인계…`로 다시 연다 */
export function HandoffKindInput({ issue, kindPicker }: HandoffKindInputProps) {
  const [open, setOpen] = useState(true);
  return (
    <div className="flex items-center justify-end gap-2">
      {kindPicker}
      <Button onClick={() => setOpen(true)}>인계…</Button>
      {open && (
        <HandoffDialog target={issue} open onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
