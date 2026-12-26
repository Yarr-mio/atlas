import {
  DEV_BRANCH_NAME_MAX,
  DEV_DOC_TITLE_MAX,
  type DevDocTree,
  showsRepositorySplit,
} from '@polaris/schema';
import { FileText } from 'lucide-react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { CategoryTabs } from '@/features/dev-docs/components/CategoryTabs';
import {
  isCommonLocation,
  isNewBranchLocation,
  locationOptions,
  type NewDevDocForm,
  newDocPathPreview,
} from '@/features/dev-docs/lib/new-doc-form';
import { Input, Select } from '@/ui';

/** 창 아래 `만들기` 버튼이 가리키는 폼 */
export const NEW_DOC_FORM_ID = 'create-dev-doc';
const ENTER = 'Enter';
const PICK_REPOSITORY = '레포를 고르세요';

interface FieldsProps {
  tree: DevDocTree;
  form: NewDevDocForm;
  onChange: (next: NewDevDocForm) => void;
  /** 위치 · 레포 목록이 열리고 닫힐 때 알린다 */
  onListOpenChange: (open: boolean) => void;
}

export interface NewDevDocFieldsProps extends FieldsProps {
  message: string | undefined;
  onSubmit: () => void;
  children?: ReactNode;
}

/** 위치가 "새 브랜치 폴더"일 때: 레포(2개 이상이면 직접 고름, 결정 6) · 브랜치 이름 */
function NewBranchFields({
  tree,
  form,
  onChange,
  onListOpenChange,
}: FieldsProps) {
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
          onOpenChange={onListOpenChange}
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

function PathPreview({ tree, form }: Pick<FieldsProps, 'tree' | 'form'>) {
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

function blockComposingEnter(event: KeyboardEvent<HTMLFormElement>) {
  if (event.key === ENTER && event.nativeEvent.isComposing) {
    event.preventDefault();
  }
}

/** 위치 · 카테고리 · 제목 · 파일명 미리보기. children은 그 아래 절(기획 연결 제안) */
export function NewDevDocFields({
  tree,
  form,
  message,
  onChange,
  onListOpenChange,
  onSubmit,
  children,
}: NewDevDocFieldsProps) {
  const common = isCommonLocation(form);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form
      id={NEW_DOC_FORM_ID}
      onSubmit={submit}
      onKeyDown={blockComposingEnter}
      className="flex flex-col gap-3"
    >
      <Select
        label="위치 (공통 문서 또는 브랜치 폴더)"
        value={form.location}
        options={locationOptions(tree)}
        onChange={(location) => onChange({ ...form, location })}
        onOpenChange={onListOpenChange}
      />
      {isNewBranchLocation(form) && (
        <NewBranchFields
          tree={tree}
          form={form}
          onChange={onChange}
          onListOpenChange={onListOpenChange}
        />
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
      {children}
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </form>
  );
}
