import { X } from 'lucide-react';
import { createContext, type ReactNode, useContext, useId } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from '@/ui';

const RightPanelSlotContext = createContext<HTMLElement | null>(null);

/** 문서 화면이 패널 자리(DOM)를 편집기에 내려 준다 */
export const RightPanelSlotProvider = RightPanelSlotContext.Provider;

/** 문서 화면이 내려 준 패널 자리. 없으면 null */
export function useRightPanelSlot(): HTMLElement | null {
  return useContext(RightPanelSlotContext);
}

export interface RightPanelProps {
  title: string;
  heading?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/**
 * 편집기가 그리는 동안 문서 화면의 오른쪽 패널이 열린다(POL-9). 닫으려면 그리지 않는다.
 * 내용은 편집기 쪽 React 트리에 남아 편집기 상태를 그대로 따라간다
 */
export function RightPanel({
  title,
  heading,
  onClose,
  children,
}: RightPanelProps) {
  const slot = useRightPanelSlot();
  const titleId = useId();
  if (!slot) {
    return null;
  }
  return createPortal(
    <aside
      aria-labelledby={heading ? undefined : titleId}
      aria-label={heading ? title : undefined}
      className="flex h-full flex-col"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-border-subtle px-4 py-3">
        {heading ?? (
          <h2 id={titleId} className="flex-1 truncate text-h3 font-semibold">
            {title}
          </h2>
        )}
        <IconButton
          label="패널 닫기"
          icon={<X aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={onClose}
        />
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </aside>,
    slot,
  );
}
