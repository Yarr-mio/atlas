import { POLICY_ROW_LIMIT } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { usePolicyEditor } from '@/editors/policy/hooks/policy-editor-context';
import { formatCount } from '@/shared/number-format';

export interface AddRowButtonProps {
  onAdd: () => void;
}

const LIMIT_TEXT = `정책 행은 문서당 ${formatCount(POLICY_ROW_LIMIT)}개까지입니다`;

/** 표 아래 `＋ 정책 행 추가`(POL-6). 문서 행 한도에 닿으면 꺼진다 */
export function AddRowButton({ onAdd }: AddRowButtonProps) {
  const { rowLimitReached } = usePolicyEditor();
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={rowLimitReached}
      title={rowLimitReached ? LIMIT_TEXT : undefined}
      className="flex h-8 w-full items-center gap-1 rounded-b-card px-3 text-caption text-text-secondary hover:bg-surface-hover disabled:cursor-not-allowed disabled:text-text-disabled [&_svg]:size-3.5"
    >
      <Plus aria-hidden />
      정책 행 추가
    </button>
  );
}
