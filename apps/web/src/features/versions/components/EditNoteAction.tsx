import { type VersionItem, versionName } from '@polaris/schema';
import { Button } from '@/ui';

/** 변경 노트 수정(CD-26) 버튼. onEdit이 없으면(노트를 고치는 중) 그리지 않는다 */
export function EditNoteAction({
  version,
  onEdit,
}: {
  version: VersionItem;
  onEdit: (() => void) | undefined;
}) {
  if (!onEdit) {
    return null;
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`${versionName(version.label)} 노트 수정`}
      onClick={onEdit}
    >
      노트 수정
    </Button>
  );
}
