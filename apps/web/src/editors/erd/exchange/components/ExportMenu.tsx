import { FileCode, Image, Upload } from 'lucide-react';
import { IconButton, Menu, MenuItem } from '@/ui';

const LABEL = '내보내기';

export interface ExportMenuProps {
  busy: boolean;
  onDbml: () => void;
  onPng: () => void;
}

/** 캔버스 오른쪽 위 `내보내기` 메뉴: DBML · PNG */
export function ExportMenu({ busy, onDbml, onPng }: ExportMenuProps) {
  return (
    <div className="absolute top-4 right-4 z-10">
      <Menu
        label={LABEL}
        trigger={(props) => (
          <IconButton
            {...props}
            variant="secondary"
            label={LABEL}
            icon={<Upload />}
          />
        )}
      >
        <MenuItem icon={<FileCode />} onSelect={onDbml}>
          DBML
        </MenuItem>
        <MenuItem icon={<Image />} disabled={busy} onSelect={onPng}>
          PNG
        </MenuItem>
      </Menu>
    </div>
  );
}
