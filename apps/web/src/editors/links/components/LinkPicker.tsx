import type { LinkView } from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { AddLinkForm } from '@/editors/links/components/AddLinkForm';
import type { LinkProject } from '@/editors/links/hooks/link-scope';
import type { PickedTarget } from '@/editors/links/hooks/use-link-writes';
import type { KindChoice } from '@/editors/links/lib/link-labels';
import { Button, cx } from '@/ui';

const RETARGET_TITLE = '대상 바꾸기';

/** 고르기 상자: 닫힘 · 새 연결 · 끊긴 연결의 대상 바꾸기 */
export type Picking = { readonly retarget: LinkView | null } | null;

export interface LinkPickerProps {
  project: LinkProject;
  picking: Picking;
  onPicking: (next: Picking) => void;
  /** `＋` 버튼과 상자의 이름 */
  addTitle: string;
  choices: readonly KindChoice[];
  hidden: ReadonlySet<string>;
  onPick: (target: PickedTarget) => void;
  className?: string;
}

/** `＋ 연결 추가` 버튼, 누르면 그 자리에 고르기 상자 */
export function LinkPicker({
  project,
  picking,
  onPicking,
  addTitle,
  choices,
  hidden,
  onPick,
  className,
}: LinkPickerProps) {
  if (!picking) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className={cx('self-start', className)}
        leadingIcon={<Plus aria-hidden />}
        onClick={() => onPicking({ retarget: null })}
      >
        {addTitle}
      </Button>
    );
  }
  return (
    <AddLinkForm
      project={project}
      title={picking.retarget ? RETARGET_TITLE : addTitle}
      choices={choices}
      hidden={hidden}
      className={className}
      onPick={(target) => {
        onPick(target);
        onPicking(null);
      }}
      onCancel={() => onPicking(null)}
    />
  );
}
