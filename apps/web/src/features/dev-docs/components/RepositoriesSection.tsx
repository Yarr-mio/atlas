import {
  type GitHubConnectResult,
  type ProjectRepository,
  type ProjectRepositoryList,
  REPOSITORY_ALIAS_MAX,
  RepositoryAlias,
  RepositoryFullName,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { repositoryApi } from '@/features/dev-docs/api/api';
import {
  useInvalidateRepositories,
  useRepositories,
} from '@/features/dev-docs/hooks/use-dev-docs';
import { RepositoryRow } from '@/features/dev-docs/components/RepositoryRow';
import { ConnectResultNotice } from '@/features/dev-docs/github-app';
import { useAction } from '@/shared/use-action';
import { Button, Card, Dialog, Input } from '@/ui';

const EMPTY =
  '연결한 레포가 없습니다. 레포가 없어도 개발 문서는 쓸 수 있습니다.';
const ADD_FORM_ID = 'add-repository';
const ALIAS_FORM_ID = 'repository-alias';

const EDIT = { add: 'add', alias: 'alias', remove: 'remove' } as const;

/** 창 하나의 상태: 레포 추가 · 별칭 변경 · 해제 확인 */
type Editing =
  | { kind: typeof EDIT.add }
  | { kind: typeof EDIT.alias; repository: ProjectRepository }
  | { kind: typeof EDIT.remove; repository: ProjectRepository };

interface DialogBaseProps {
  ws: string;
  projectKey: string;
  onClose: () => void;
}

function ErrorLine({ message }: { message: string | undefined }) {
  return message ? (
    <p role="alert" className="text-body-sm text-text-danger">
      {message}
    </p>
  ) : null;
}

function AddRepositoryDialog({ ws, projectKey, onClose }: DialogBaseProps) {
  const [fullName, setFullName] = useState('');
  const [alias, setAlias] = useState('');
  const action = useAction(onClose);
  const parsedName = RepositoryFullName.safeParse(fullName);
  const parsedAlias = RepositoryAlias.safeParse(alias);
  const ready = parsedName.success && parsedAlias.success;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!parsedName.success || !parsedAlias.success || action.busy) {
      return;
    }
    const input = { fullName: parsedName.data, alias: parsedAlias.data };
    void action.run(() => repositoryApi.create(ws, projectKey, input));
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="레포 추가"
      description="GitHub 레포를 owner/name으로 적고 짧은 별칭을 붙입니다."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            type="submit"
            form={ADD_FORM_ID}
            disabled={!ready || action.busy}
          >
            추가
          </Button>
        </>
      }
    >
      <form id={ADD_FORM_ID} onSubmit={submit} className="flex flex-col gap-3">
        <Input
          label="레포"
          placeholder="org/atlas-web"
          value={fullName}
          onChange={(event) => setFullName(event.currentTarget.value)}
        />
        <Input
          label="별칭"
          help="2~12자, 프로젝트 안에서 겹치지 않게"
          placeholder="FE"
          value={alias}
          maxLength={REPOSITORY_ALIAS_MAX}
          onChange={(event) => setAlias(event.currentTarget.value)}
        />
        <ErrorLine message={action.message} />
      </form>
    </Dialog>
  );
}

function AliasDialog({
  ws,
  projectKey,
  repository,
  onClose,
}: DialogBaseProps & { repository: ProjectRepository }) {
  const [alias, setAlias] = useState(repository.alias);
  const action = useAction(onClose);
  const parsed = RepositoryAlias.safeParse(alias);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!parsed.success || action.busy) {
      return;
    }
    const input = { alias: parsed.data };
    void action.run(() =>
      repositoryApi.update(ws, projectKey, repository.id, input),
    );
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="별칭 변경"
      description={repository.fullName}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            type="submit"
            form={ALIAS_FORM_ID}
            disabled={!parsed.success || action.busy}
          >
            저장
          </Button>
        </>
      }
    >
      <form
        id={ALIAS_FORM_ID}
        onSubmit={submit}
        className="flex flex-col gap-3"
      >
        <Input
          label="별칭"
          value={alias}
          maxLength={REPOSITORY_ALIAS_MAX}
          onChange={(event) => setAlias(event.currentTarget.value)}
        />
        <ErrorLine message={action.message} />
      </form>
    </Dialog>
  );
}

function RemoveDialog({
  ws,
  projectKey,
  repository,
  onClose,
}: DialogBaseProps & { repository: ProjectRepository }) {
  const action = useAction(onClose);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${repository.alias} 레포 연결을 해제할까요?`}
      description="이 레포의 브랜치 폴더는 '레포 없음'이 됩니다. 문서는 그대로 남습니다."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            variant="danger"
            disabled={action.busy}
            onClick={() =>
              void action.run(() =>
                repositoryApi.remove(ws, projectKey, repository.id),
              )
            }
          >
            해제
          </Button>
        </>
      }
    >
      <ErrorLine message={action.message} />
    </Dialog>
  );
}

function EditingDialog({
  editing,
  ...base
}: DialogBaseProps & { editing: Editing }) {
  if (editing.kind === EDIT.add) {
    return <AddRepositoryDialog {...base} />;
  }
  if (editing.kind === EDIT.alias) {
    return <AliasDialog {...base} repository={editing.repository} />;
  }
  return <RemoveDialog {...base} repository={editing.repository} />;
}

function RepositoryList({
  ws,
  projectKey,
  list,
  onEdit,
}: Omit<DialogBaseProps, 'onClose'> & {
  list: ProjectRepositoryList | undefined;
  onEdit: (editing: Editing) => void;
}) {
  if (!list || list.items.length === 0) {
    return <p className="text-body-sm text-text-tertiary">{EMPTY}</p>;
  }
  return (
    <ul aria-label="연결한 레포" className="flex flex-col">
      {list.items.map((repository) => (
        <RepositoryRow
          key={repository.id}
          ws={ws}
          projectKey={projectKey}
          repository={repository}
          app={list.githubApp}
          onEditAlias={() => onEdit({ kind: EDIT.alias, repository })}
          onRemove={() => onEdit({ kind: EDIT.remove, repository })}
        />
      ))}
    </ul>
  );
}

export interface RepositoriesSectionProps {
  ws: string;
  projectKey: string;
  /** GitHub에서 App 연결을 마치고 돌아온 결과 */
  connectResult?: GitHubConnectResult;
  onConnectResultDismiss: () => void;
}

/** F09 · D10 프로젝트 레포(D-13): 목록 · 수동 등록 · 별칭 변경 · 해제. 서버가 감사 로그에 남긴다 */
export function RepositoriesSection({
  ws,
  projectKey,
  connectResult,
  onConnectResultDismiss,
}: RepositoriesSectionProps) {
  const { data } = useRepositories(ws, projectKey);
  const reload = useInvalidateRepositories(ws);
  const [editing, setEditing] = useState<Editing>();
  const close = () => {
    setEditing(undefined);
    reload();
  };
  return (
    <Card
      title="레포"
      action={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setEditing({ kind: EDIT.add })}
        >
          <Plus aria-hidden />
          레포 추가
        </Button>
      }
    >
      {connectResult && (
        <ConnectResultNotice
          result={connectResult}
          onDismiss={onConnectResultDismiss}
        />
      )}
      <RepositoryList
        ws={ws}
        projectKey={projectKey}
        list={data}
        onEdit={setEditing}
      />
      {editing && (
        <EditingDialog
          ws={ws}
          projectKey={projectKey}
          editing={editing}
          onClose={close}
        />
      )}
    </Card>
  );
}
