import {
  DEV_BRANCH_NAME_MAX,
  DEV_DOC_CATEGORIES,
  DEV_DOC_CATEGORY_LABEL,
  DEV_DOC_TITLE_MAX,
  type DevDocCategory,
  type DevDocTree,
  showsRepositorySplit,
} from '@polaris/schema';
import { type FormEvent, type KeyboardEvent, useState } from 'react';
import {
  useCreateDevDoc,
  useDevDocTree,
} from '@/features/dev-docs/hooks/use-dev-docs';
import {
  branchesFor,
  initialNewDevDocForm,
  type NewDevDocForm,
  newDevDocBody,
  NO_REPOSITORY,
  previewLocation,
  withRepository,
} from '@/features/dev-docs/lib/new-doc-form';
import {
  fileNamePreview,
  NO_REPOSITORY_LABEL,
} from '@/features/dev-docs/lib/path';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, Input, Select, type SelectOption } from '@/ui';

const FORM_ID = 'create-dev-doc';
const ENTER = 'Enter';
const CREATE_FAILED = '문서를 만들지 못했습니다.';

const CATEGORY_OPTIONS: SelectOption<DevDocCategory>[] = DEV_DOC_CATEGORIES.map(
  (category) => ({ value: category, label: DEV_DOC_CATEGORY_LABEL[category] }),
);

export interface NewDevDocDialogProps {
  ws: string;
  projectKey: string;
  open: boolean;
  onClose: () => void;
  onCreated: (devDocId: string) => void;
}

function repositoryOptions(tree: DevDocTree): SelectOption<string>[] {
  return [
    ...tree.repositories.map(({ id, alias, fullName }) => ({
      value: id,
      label: `${alias} · ${fullName}`,
    })),
    { value: NO_REPOSITORY, label: NO_REPOSITORY_LABEL },
  ];
}

function LocationFields({
  tree,
  form,
  onChange,
}: {
  tree: DevDocTree;
  form: NewDevDocForm;
  onChange: (next: NewDevDocForm) => void;
}) {
  const branches = branchesFor(tree, form);
  return (
    <>
      {showsRepositorySplit(tree.repositories.length) && (
        <Select
          label="레포"
          value={form.repositoryId}
          options={repositoryOptions(tree)}
          onChange={(id) => onChange(withRepository(tree, form, id))}
        />
      )}
      {branches.length > 0 ? (
        <Select
          label="브랜치 폴더"
          value={form.branchId}
          options={branches.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(branchId) => onChange({ ...form, branchId })}
        />
      ) : (
        <Input
          label="브랜치 이름"
          help="이 이름으로 브랜치 폴더를 새로 만듭니다."
          placeholder="feat/21-chat-api"
          value={form.branchName}
          maxLength={DEV_BRANCH_NAME_MAX}
          onChange={(event) =>
            onChange({ ...form, branchName: event.currentTarget.value })
          }
        />
      )}
      <Select
        label="카테고리"
        value={form.category}
        options={CATEGORY_OPTIONS}
        onChange={(category) => onChange({ ...form, category })}
      />
    </>
  );
}

/** "기획 연결 제안 (선택)" 자리. 후보 계산은 W12-04(D-17) */
function PlanningLinkSlot() {
  return (
    <section aria-label="기획 연결 제안" className="flex flex-col gap-1">
      <h3 className="text-body-sm font-medium text-text">
        기획 연결 제안 <span className="text-text-tertiary">(선택)</span>
      </h3>
      <p className="text-caption text-text-tertiary">
        연결할 기획 후보가 아직 없습니다.
      </p>
    </section>
  );
}

function blockComposingEnter(event: KeyboardEvent<HTMLFormElement>) {
  if (event.key === ENTER && event.nativeEvent.isComposing) {
    event.preventDefault();
  }
}

function NewDevDocFields({
  tree,
  form,
  message,
  onChange,
  onSubmit,
}: {
  tree: DevDocTree;
  form: NewDevDocForm;
  message: string | undefined;
  onChange: (next: NewDevDocForm) => void;
  onSubmit: () => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form
      id={FORM_ID}
      onSubmit={submit}
      onKeyDown={blockComposingEnter}
      className="flex flex-col gap-3"
    >
      <LocationFields tree={tree} form={form} onChange={onChange} />
      <Input
        label="제목"
        value={form.title}
        maxLength={DEV_DOC_TITLE_MAX}
        onChange={(event) =>
          onChange({ ...form, title: event.currentTarget.value })
        }
      />
      <p
        aria-label="파일명 미리보기"
        className="text-caption text-text-tertiary"
      >
        {fileNamePreview({
          ...previewLocation(tree, form),
          category: form.category,
          title: form.title,
          now: new Date(),
        })}
      </p>
      <PlanningLinkSlot />
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </form>
  );
}

/** D03 새 문서: 위치 · 제목 → 파일명 미리보기 → 만들기. 경로는 서버가 정한다(D-2) */
export function NewDevDocDialog({
  ws,
  projectKey,
  open,
  onClose,
  onCreated,
}: NewDevDocDialogProps) {
  const { data: tree } = useDevDocTree(ws, projectKey);
  const create = useCreateDevDoc(ws, projectKey);
  const [message, setMessage] = useState<string>();
  const [draft, setDraft] = useState<NewDevDocForm>();
  const form = draft ?? (tree && initialNewDevDocForm(tree));
  const body = tree && form ? newDevDocBody(tree, form) : null;

  const submit = () => {
    if (!body || create.isPending) {
      return;
    }
    setMessage(undefined);
    create.mutate(body, {
      onSuccess: (head) => onCreated(head.id),
      onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="새 문서"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            disabled={!body || create.isPending}
          >
            만들기
          </Button>
        </>
      }
    >
      {tree && form && (
        <NewDevDocFields
          tree={tree}
          form={form}
          message={message}
          onChange={setDraft}
          onSubmit={submit}
        />
      )}
    </Dialog>
  );
}
