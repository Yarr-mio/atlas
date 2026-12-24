import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface ItemLinkProps {
  id: string;
  children: string;
  className?: string;
}

/** 같은 문서 안 다른 항목으로 가는 파란 이름(D12) */
export function ItemLink({ id, children, className }: ItemLinkProps) {
  const { open } = useApiSpec();
  return (
    <button
      type="button"
      onClick={() => open(id)}
      className={cx(
        'min-w-0 truncate rounded-sm font-mono text-body-sm font-normal text-text-accent hover:underline',
        FOCUS_RING,
        className,
      )}
    >
      {children}
    </button>
  );
}
