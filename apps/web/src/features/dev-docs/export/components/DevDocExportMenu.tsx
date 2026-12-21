import type { DevDocHead } from '@polaris/schema';
import { Download } from 'lucide-react';
import {
  type ExportTarget,
  useMarkdownExport,
} from '@/features/dev-docs/export/hooks/use-markdown-export';
import {
  BODY_VARIANT_LABEL,
  BODY_VARIANTS,
} from '@/features/dev-docs/lib/variant';
import { IconButton, Menu, MenuItem } from '@/ui';

const MENU_LABEL = 'Markdown 내보내기';

export interface DevDocExportMenuProps extends ExportTarget {
  documents: DevDocHead['documents'];
}

/** 문서 머리의 내보내기(D-11): 사람용 · AI용 중 하나를 .md로. 없는 본문은 고를 수 없다 */
export function DevDocExportMenu({
  documents,
  ...target
}: DevDocExportMenuProps) {
  const { exportVariant, busy, message } = useMarkdownExport(target);
  return (
    <div className="flex items-center gap-2">
      {message && (
        <p role="alert" className="text-caption text-text-danger">
          {message}
        </p>
      )}
      <Menu
        label={MENU_LABEL}
        trigger={(trigger) => (
          <IconButton
            {...trigger}
            variant="ghost"
            size="sm"
            label={MENU_LABEL}
            icon={<Download aria-hidden />}
            disabled={busy}
          />
        )}
      >
        {BODY_VARIANTS.map((variant) => (
          <MenuItem
            key={variant}
            disabled={documents[variant] === null}
            onSelect={() => void exportVariant(variant)}
          >
            {`${BODY_VARIANT_LABEL[variant]} .md 내려받기`}
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}
