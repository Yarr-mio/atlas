import type { DevDocHead } from '@polaris/schema';
import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { exportItemLabel, useMarkdownExport } from '@/features/dev-docs/export';
import { BODY_VARIANTS } from '@/features/dev-docs/lib/variant';
import { RenameDevDocDialog } from '@/features/dev-docs/manage/components/RenameDevDocDialog';
import { TrashDevDocDialog } from '@/features/dev-docs/manage/components/TrashDevDocDialog';
import {
  type DevDocTrash,
  useDevDocTrash,
} from '@/features/dev-docs/manage/hooks/dev-doc-trash';
import type { DevDocTarget } from '@/features/dev-docs/manage/hooks/use-rename-dev-doc';
import { IconButton, Menu, MenuItem } from '@/ui';

const MENU_LABEL = '문서 메뉴';
const OpenDialog = { Rename: 'rename', Trash: 'trash' } as const;
type OpenDialog = (typeof OpenDialog)[keyof typeof OpenDialog];

/** 메뉴에서 연 창: 이름 바꾸기 · 휴지통 확인 */
function MenuDialog({
  dialog,
  target,
  head,
  trash,
  onClose,
}: DevDocMenuProps & {
  dialog: OpenDialog | null;
  trash: DevDocTrash | null;
  onClose: () => void;
}) {
  if (dialog === OpenDialog.Rename) {
    return (
      <RenameDevDocDialog
        open
        title={head.title}
        onClose={onClose}
        {...target}
      />
    );
  }
  return dialog === OpenDialog.Trash && trash ? (
    <TrashDevDocDialog
      open
      fileName={head.fileName}
      trash={trash}
      onClose={onClose}
      {...target}
    />
  ) : null;
}

export interface DevDocMenuProps {
  target: DevDocTarget;
  head: DevDocHead;
}

/**
 * 문서 머리 `⋯` 메뉴(D1 · W11 결정 4): 이름 바꾸기 · 휴지통으로 옮기기 · Markdown 내보내기(사람용 · AI용).
 * 고정 문서는 메뉴가 없다(머리가 그리지 않는다)
 */
export function DevDocMenu({ target, head }: DevDocMenuProps) {
  const trash = useDevDocTrash();
  const exporter = useMarkdownExport(target);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);
  return (
    <div className="flex items-center gap-2">
      {exporter.message && (
        <p role="alert" className="text-caption text-text-danger">
          {exporter.message}
        </p>
      )}
      <Menu
        label={MENU_LABEL}
        trigger={(trigger) => (
          <IconButton
            {...trigger}
            variant="secondary"
            label={MENU_LABEL}
            icon={<MoreHorizontal aria-hidden />}
          />
        )}
      >
        <MenuItem onSelect={() => setDialog(OpenDialog.Rename)}>
          이름 바꾸기
        </MenuItem>
        {trash && (
          <MenuItem onSelect={() => setDialog(OpenDialog.Trash)}>
            휴지통으로 옮기기
          </MenuItem>
        )}
        {BODY_VARIANTS.map((variant) => (
          <MenuItem
            key={variant}
            disabled={head.documents[variant] === null || exporter.busy}
            onSelect={() => void exporter.exportVariant(variant)}
          >
            {exportItemLabel(variant)}
          </MenuItem>
        ))}
      </Menu>
      <MenuDialog
        dialog={dialog}
        target={target}
        head={head}
        trash={trash}
        onClose={close}
      />
    </div>
  );
}
