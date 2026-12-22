import {
  DEV_BRANCH_NAME_MAX,
  DEV_DOC_TITLE_MAX,
  type DevDocHead,
  type DevDocTree,
  showsRepositorySplit,
} from '@polaris/schema';
import { FileText } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { useCreateCommonDoc } from '@/features/dev-docs/common';
import { CategoryTabs } from '@/features/dev-docs/components/CategoryTabs';
import {
  useCreateDevDoc,
  useDevDocTree,
} from '@/features/dev-docs/hooks/use-dev-docs';
import {
  initialNewDevDocForm,
  isCommonLocation,
  isNewBranchLocation,
  locationOptions,
  type NewDevDocForm,
  type NewDocRequest,
  newDocPathPreview,
  newDocRequest,
} from '@/features/dev-docs/lib/new-doc-form';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, Input, Select } from '@/ui';

const FORM_ID = 'create-dev-doc';
const ENTER = 'Enter';
const CREATE_FAILED = '문서를 만들지 못했습니다.';
const PICK_REPOSITORY = '레포를 고르세요';

export interface NewDevDocDialogProps {
  ws: string;
  projectKey: string;
  open: boolean;
  /** 공통 문서 머리의 `＋`로 열면 위치가 공통 문서로 정해져 있다 */
  common?: boolean;
  onClose: () => void;
  onCreated: (devDocId: string) => void;
}

interface FieldsProps {
  tree: DevDocTree;
  form: NewDevDocForm;
  onChange: (next: NewDevDocForm) => void;
}

/** 위치가 "새 브랜치 폴더"일 때: 레포(2개 이상이면 직접 고름, 결정 6) · 브랜치 이름 */
function NewBranchFields({ tree, form, onChange }: FieldsProps) {
  return (
    <>
      {showsRepositorySplit(tree.repositories.length) && (
        <Select
          label="레포"
          placeholder={PICK_REPOSITORY}
          value={form.repositoryId}
          options={tree.repositories.map(({ id, alias, fullName }) => ({
            value: id,
            label: `${alias} · ${fullName}`,
          }))}
          onChange={(repositoryId) => onChange({ ...form, repositoryId })}
        />
      )}
      <Input
        label="브랜치 이름 (git 브랜치와 같게)"
        placeholder="feat/21-chat-api"
        value={form.branchName}
        maxLength={DEV_BRANCH_NAME_MAX}
        onChange={(event) =>
          onChange({ ...form, branchName: event.currentTarget.value })
        }
      />
    </>
  );
}

function PathPreview({ tree, form }: Omit<FieldsProps, 'onChange'>) {
  return (
    <div className="flex flex-col gap-1 rounded-control bg-surface-muted px-3 py-2.5">
      <span className="text-caption text-text-tertiary">파일명 미리보기</span>
      <p
        aria-label="파일명 미리보기"
        className="flex items-center gap-1.5 font-mono text-body-sm break-all text-text [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-icon"
      >
        <FileText aria-hidden />
        {newDocPathPreview(tree, form, new Date())}
      </p>
    </div>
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
}: FieldsProps & { message: string | undefined; onSubmit: () => void }) {
  const common = isCommonLocation(form);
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
      <Select
        label="위치 (공통 문서 또는 브랜치 폴더)"
        value={form.location}
        options={locationOptions(tree)}
        onChange={(location) => onChange({ ...form, location })}
      />
      {isNewBranchLocation(form) && (
        <NewBranchFields tree={tree} form={form} onChange={onChange} />
      )}
      {!common && (
        <CategoryTabs
          value={form.category}
          onChange={(category) => onChange({ ...form, category })}
        />
      )}
      <Input
        label="제목"
        value={form.title}
        maxLength={DEV_DOC_TITLE_MAX}
        onChange={(event) =>
          onChange({ ...form, title: event.currentTarget.value })
        }
      />
      <PathPreview tree={tree} form={form} />
      {!common && <PlanningLinkSlot />}
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </form>
  );
}

/** 공통 자유 문서 · 폴더 문서 만들기를 한 요청으로 */
function useCreateNewDoc(ws: string, projectKey: string) {
  const createDoc = useCreateDevDoc(ws, projectKey);
  const createCommon = useCreateCommonDoc(ws, projectKey);
  return {
    pending: createDoc.isPending || createCommon.isPending,
    create: (request: NewDocRequest): Promise<DevDocHead> =>
      request.common
        ? createCommon.mutateAsync(request.input)
        : createDoc.mutateAsync(request.input),
  };
}

/**
 * D03 새 문서: 위치 한 칸(공통 문서 · 브랜치 폴더 · 새 브랜치 폴더) → 카테고리(폴더 문서만) · 제목 →
 * 파일명 미리보기 → 만들기. 경로는 서버가 정한다(D-2)
 */
export function NewDevDocDialog({
  ws,
  projectKey,
  open,
  common = false,
  onClose,
  onCreated,
}: NewDevDocDialogProps) {
  const { data: tree } = useDevDocTree(ws, projectKey);
  const { create, pending } = useCreateNewDoc(ws, projectKey);
  const [message, setMessage] = useState<string>();
  const [draft, setDraft] = useState<NewDevDocForm>();
  const form = draft ?? (tree && initialNewDevDocForm(tree, common));
  const request = tree && form ? newDocRequest(tree, form) : null;

  const submit = () => {
    if (!request || pending) {
      return;
    }
    setMessage(undefined);
    create(request).then(
      (head) => onCreated(head.id),
      (cause: unknown) => setMessage(errorMessage(cause, CREATE_FAILED)),
    );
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
          <Button type="submit" form={FORM_ID} disabled={!request || pending}>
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
