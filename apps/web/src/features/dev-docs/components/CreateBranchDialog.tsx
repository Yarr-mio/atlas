import {
  DEV_BRANCH_NAME_MAX,
  DevBranchName,
  devBranchSlug,
  type ProjectRepository,
  showsRepositorySplit,
} from '@polaris/schema';
import { FolderGit2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useCreateDevBranch } from '@/features/dev-docs/hooks/use-dev-docs';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, Input, Select } from '@/ui';

const FORM_ID = 'create-dev-branch';
const CREATE_FAILED = '브랜치 폴더를 만들지 못했습니다.';
const PICK_REPOSITORY = '레포를 고르세요';
const PREVIEW_SEPARATOR = ' / ';

export interface CreateBranchDialogProps {
  ws: string;
  projectKey: string;
  repositories: readonly ProjectRepository[];
  open: boolean;
  onClose: () => void;
}

/** 레포 줄: 2개 이상이면 미리 고르지 않고 직접 고르기(필수, 결정 6), 1개면 그 레포로 정해짐, 0개면 없음(D-7) */
function RepositoryField({
  repositories,
  value,
  onChange,
}: {
  repositories: readonly ProjectRepository[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [only] = repositories;
  if (showsRepositorySplit(repositories.length)) {
    return (
      <Select
        label="레포"
        placeholder={PICK_REPOSITORY}
        value={value}
        options={repositories.map(({ id, alias, fullName }) => ({
          value: id,
          label: `${alias} · ${fullName}`,
        }))}
        onChange={onChange}
      />
    );
  }
  if (only) {
    return (
      <p className="text-body-sm text-text-secondary">
        레포 {only.alias} · {only.fullName}
      </p>
    );
  }
  return null;
}

/** D11 폴더 미리보기 `BE / feat-24-saved-api`(별칭은 레포 2개 이상이고 골랐을 때만) */
function FolderPreview({
  alias,
  name,
}: {
  alias: string | undefined;
  name: string;
}) {
  const slug = devBranchSlug(name.trim());
  return (
    <div className="flex flex-col gap-1 rounded-control bg-surface-muted px-3 py-2.5">
      <span className="text-caption text-text-tertiary">폴더 미리보기</span>
      <p
        aria-label="폴더 미리보기"
        className="flex items-center gap-1.5 font-mono text-body-sm break-all text-text [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-icon"
      >
        <FolderGit2 aria-hidden />
        {(alias ? [alias, slug] : [slug]).join(PREVIEW_SEPARATOR)}
      </p>
    </div>
  );
}

interface BranchFormProps {
  repositories: readonly ProjectRepository[];
  repositoryId: string;
  name: string;
  message: string | undefined;
  onPick: (repositoryId: string) => void;
  onName: (name: string) => void;
  onSubmit: () => void;
}

function BranchForm({
  repositories,
  repositoryId,
  name,
  message,
  onPick,
  onName,
  onSubmit,
}: BranchFormProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-3">
      <RepositoryField
        repositories={repositories}
        value={repositoryId}
        onChange={onPick}
      />
      <Input
        label="브랜치 이름 (git 브랜치와 같게)"
        placeholder="feat/21-chat-api"
        value={name}
        maxLength={DEV_BRANCH_NAME_MAX}
        onChange={(event) => onName(event.currentTarget.value)}
      />
      <FolderPreview
        alias={
          showsRepositorySplit(repositories.length)
            ? repositories.find(({ id }) => id === repositoryId)?.alias
            : undefined
        }
        name={name}
      />
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </form>
  );
}

function CreateFooter({
  onCancel,
  disabled,
}: {
  onCancel: () => void;
  disabled: boolean;
}) {
  return (
    <>
      <Button variant="secondary" onClick={onCancel}>
        취소
      </Button>
      <Button type="submit" form={FORM_ID} disabled={disabled}>
        만들기
      </Button>
    </>
  );
}

/** 보낼 레포: 2개 이상이면 고른 레포(아직 안 골랐으면 null), 1개 이하면 서버가 정한다(D-7) */
function repositoryInput(
  repositories: readonly ProjectRepository[],
  picked: string,
): { repositoryId?: string } | null {
  if (!showsRepositorySplit(repositories.length)) {
    return {};
  }
  return repositories.some(({ id }) => id === picked)
    ? { repositoryId: picked }
    : null;
}

/** D11 새 브랜치 폴더. 만든 사람이 기본 담당이다 */
export function CreateBranchDialog({
  ws,
  projectKey,
  repositories,
  open,
  onClose,
}: CreateBranchDialogProps) {
  const [name, setName] = useState('');
  const [picked, setPicked] = useState('');
  const [message, setMessage] = useState<string>();
  const create = useCreateDevBranch(ws, projectKey);
  const parsed = DevBranchName.safeParse(name);
  const repository = repositoryInput(repositories, picked);
  const ready = parsed.success && repository !== null;
  const close = () => {
    setName('');
    setPicked('');
    setMessage(undefined);
    onClose();
  };
  const submit = () => {
    if (!parsed.success || repository === null || create.isPending) {
      return;
    }
    setMessage(undefined);
    create.mutate(
      { name: parsed.data, ...repository },
      {
        onSuccess: close,
        onError: (cause) => setMessage(errorMessage(cause, CREATE_FAILED)),
      },
    );
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="새 브랜치 폴더"
      footer={
        <CreateFooter onCancel={close} disabled={!ready || create.isPending} />
      }
    >
      <BranchForm
        repositories={repositories}
        repositoryId={picked}
        name={name}
        message={message}
        onPick={setPicked}
        onName={setName}
        onSubmit={submit}
      />
    </Dialog>
  );
}
