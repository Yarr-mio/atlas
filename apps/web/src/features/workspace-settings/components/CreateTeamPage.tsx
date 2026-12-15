import { WorkspaceSlug } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { Button, Input } from '@/ui';
import { AuthCard } from '@/features/auth';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import { suggestSlug } from '@/features/workspace-settings/lib/format';
import { useAction } from '@/shared/use-action';

export interface CreateTeamFormProps {
  busy?: boolean;
  message?: string;
  onSubmit: (name: string, slug: string) => void;
}

/** A04 팀 만들기 카드: 이름 + 주소(접두어 회색). 주소는 이름에서 제안하고, 손대면 그대로 둔다 */
export function CreateTeamForm({
  busy,
  message,
  onSubmit,
}: CreateTeamFormProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const shownSlug = slugEdited ? slug : suggestSlug(name);
  const slugError =
    shownSlug && !WorkspaceSlug.safeParse(shownSlug).success
      ? '소문자 · 숫자 · 하이픈으로 2자 이상 써 주세요.'
      : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(name.trim(), shownSlug);
  };

  return (
    <AuthCard title="팀 만들기">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Input
          label="이름"
          size="lg"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Input
          label="주소"
          size="lg"
          prefix={`${window.location.host}/w/`}
          value={shownSlug}
          error={slugError ?? message}
          onChange={(event) => {
            setSlugEdited(true);
            setSlug(event.target.value.toLowerCase());
          }}
        />
        <Button
          type="submit"
          size="lg"
          disabled={
            busy || !name.trim() || !shownSlug || slugError !== undefined
          }
        >
          만들기
        </Button>
      </form>
    </AuthCard>
  );
}

export interface CreateTeamPageProps {
  onCreated: (slug: string) => void;
}

const NOTHING_AFTER = () => undefined;

export function CreateTeamPage({ onCreated }: CreateTeamPageProps) {
  const action = useAction(NOTHING_AFTER);
  return (
    <CreateTeamForm
      busy={action.busy}
      message={action.message}
      onSubmit={(name, slug) =>
        void action.run(async () => {
          const workspace = await workspaceApi.create({ name, slug });
          onCreated(workspace.slug);
        })
      }
    />
  );
}
