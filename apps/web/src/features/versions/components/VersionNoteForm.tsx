import type { VersionItem } from '@polaris/schema';
import { useState } from 'react';
import { NoteFields } from '@/features/versions/components/NoteFields';
import { useEditNote } from '@/features/versions/hooks/use-edit-note';
import {
  notesChanged,
  notesReady,
  type VersionNotes,
} from '@/features/versions/lib/tag-form';
import { Button } from '@/ui';

/**
 * 버전 행 안의 변경 노트 수정(CD-26). 번호 · 내용은 고칠 수 없다. 첫 버전만 노트를 비울 수 있다(CD-14).
 * 처음 노트와 같으면 저장하지 않는다
 */
export function VersionNoteForm({
  documentId,
  version,
  first,
  onDone,
}: {
  documentId: string;
  version: VersionItem;
  first: boolean;
  onDone: () => void;
}) {
  const [notes, setNotes] = useState<VersionNotes>({
    changeSummary: version.changeSummary ?? '',
    changeReason: version.changeReason ?? '',
  });
  const edit = useEditNote(documentId, version.id, onDone);
  return (
    <div className="flex flex-col gap-3 pl-6">
      <NoteFields value={notes} onChange={setNotes} />
      {edit.message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {edit.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onDone}>
          취소
        </Button>
        <Button
          size="sm"
          disabled={
            !notesChanged(version, notes) ||
            !notesReady(notes, first) ||
            edit.busy
          }
          onClick={() => edit.submit(notes)}
        >
          노트 저장
        </Button>
      </div>
    </div>
  );
}
