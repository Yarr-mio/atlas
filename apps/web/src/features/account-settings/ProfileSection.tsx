import type { Me } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { Avatar, Button, Input } from '@/ui';
import { accountApi } from '@/features/account-settings/api';
import { SettingsCard } from '@/features/account-settings/SettingsCard';
import { useAction } from '@/features/account-settings/useAction';

export interface ProfileSectionProps {
  me: Me;
  onSaved: () => void;
}

/** 프로필 탭: 표시 이름. 계정 이메일은 로그인 방법 탭에서 고른다 */
export function ProfileSection({ me, onSaved }: ProfileSectionProps) {
  const [name, setName] = useState(me.name);
  const action = useAction(onSaved);
  const trimmed = name.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run(() => accountApi.updateMe({ name: trimmed }));
  };

  return (
    <SettingsCard title="프로필">
      <form onSubmit={submit} className="flex max-w-100 flex-col gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={trimmed || me.name} size={32} />
          <span className="text-body-sm text-text-secondary">{me.email}</span>
        </div>
        <Input
          label="이름"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={action.message}
        />
        <Button
          type="submit"
          className="w-fit"
          disabled={action.busy || !trimmed || trimmed === me.name}
        >
          저장
        </Button>
      </form>
    </SettingsCard>
  );
}
