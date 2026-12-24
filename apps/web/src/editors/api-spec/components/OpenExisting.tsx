import type { FixedDocEdit } from '@polaris/doc-model';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface OpenExistingProps {
  edit: FixedDocEdit;
  onOpen: (itemId: string) => void;
}

/** 이름이 겹쳐 거부됐을 때 `기존 항목으로 이동`(AC-CM-03) */
export function OpenExisting({ edit, onOpen }: OpenExistingProps) {
  return 'existing' in edit ? (
    <button
      type="button"
      onClick={() => onOpen(edit.existing)}
      className={cx(
        'rounded-sm font-medium text-text-accent hover:underline',
        FOCUS_RING,
      )}
    >
      기존 항목으로 이동
    </button>
  ) : null;
}
