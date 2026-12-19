import { VERSION_NOTE_MAX_LENGTH } from '@polaris/schema';
import type { VersionNotes } from '@/features/versions/lib/tag-form';
import { TextArea } from '@/ui';

/** 변경 노트 두 칸: 무엇을 바꿨나 · 왜 바꿨나(CD-14) */
export function NoteFields({
  value,
  onChange,
}: {
  value: VersionNotes;
  onChange: (next: VersionNotes) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextArea
        label="무엇을 바꿨나"
        value={value.changeSummary}
        maxLength={VERSION_NOTE_MAX_LENGTH}
        onChange={(event) =>
          onChange({ ...value, changeSummary: event.target.value })
        }
      />
      <TextArea
        label="왜 바꿨나"
        value={value.changeReason}
        maxLength={VERSION_NOTE_MAX_LENGTH}
        onChange={(event) =>
          onChange({ ...value, changeReason: event.target.value })
        }
      />
    </div>
  );
}
