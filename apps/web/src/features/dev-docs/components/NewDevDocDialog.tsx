import {
  NEW_DOC_FORM_ID,
  NewDevDocFields,
} from '@/features/dev-docs/components/NewDevDocFields';
import { useCreateNewDoc } from '@/features/dev-docs/hooks/use-create-new-doc';
import { useNewDocForm } from '@/features/dev-docs/hooks/use-new-doc-form';
import {
  PlanningSuggestions,
  UnlinkedDialog,
  usePlanningSuggestions,
} from '@/features/dev-docs/suggestions';
import { Button, Dialog } from '@/ui';

const TITLE = '새 문서';

export interface NewDevDocDialogProps {
  ws: string;
  projectKey: string;
  open: boolean;
  /** 공통 문서 머리의 `＋`로 열면 위치가 공통 문서로 정해져 있다 */
  common?: boolean;
  onClose: () => void;
  onCreated: (devDocId: string) => void;
}

interface NewDocButtonsProps {
  disabled: boolean;
  onCancel: () => void;
}

function NewDocButtons({ disabled, onCancel }: NewDocButtonsProps) {
  return (
    <>
      <Button variant="secondary" onClick={onCancel}>
        취소
      </Button>
      <Button type="submit" form={NEW_DOC_FORM_ID} disabled={disabled}>
        만들기
      </Button>
    </>
  );
}

/**
 * D03 새 문서: 위치 한 칸(공통 문서 · 브랜치 폴더 · 새 브랜치 폴더) → 카테고리(폴더 문서만) · 제목 →
 * 파일명 미리보기 → 기획 연결 제안(폴더 문서만, D-17) → 만들기. 경로는 서버가 정한다(D-2)
 */
export function NewDevDocDialog({
  ws,
  projectKey,
  open,
  common = false,
  onClose,
  onCreated,
}: NewDevDocDialogProps) {
  const { fields, request, folder, title } = useNewDocForm(
    ws,
    projectKey,
    common,
  );
  const suggestions = usePlanningSuggestions({ ws, projectKey, folder, title });
  const doc = useCreateNewDoc(ws, projectKey, onCreated);
  const { unlinked, pending } = doc;

  if (unlinked) {
    return (
      <UnlinkedDialog
        title={TITLE}
        items={unlinked.items}
        reason={unlinked.reason}
        pending={pending}
        onRetry={doc.retry}
        onOpenDoc={() => onCreated(unlinked.devDocId)}
      />
    );
  }
  const submit = () => {
    if (request) {
      doc.create({ request, links: suggestions.picked });
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={TITLE}
      footer={
        <NewDocButtons disabled={!request || pending} onCancel={onClose} />
      }
    >
      {fields && (
        <NewDevDocFields
          {...fields}
          message={doc.message}
          onListOpenChange={suggestions.hold}
          onSubmit={submit}
        >
          <PlanningSuggestions {...suggestions} />
        </NewDevDocFields>
      )}
    </Dialog>
  );
}
