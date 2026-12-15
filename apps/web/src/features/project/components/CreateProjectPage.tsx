import { PROJECT_NAME_MAX } from '@polaris/schema';
import { type FormEvent, useCallback, useState } from 'react';
import { AuthCard } from '@/features/auth';
import { projectApi } from '@/features/project/api/api';
import {
  firstIssueLabel,
  isValidProjectKey,
  normalizeKeyInput,
} from '@/features/project/lib/project-key';
import { useAction } from '@/shared/use-action';
import { Button, Input } from '@/ui';

const KEY_RULE = '대문자로 시작하는 영문 대문자 · 숫자 2~10자';

export interface CreateProjectPageProps {
  ws: string;
  onCreated: (projectKey: string) => void;
}

/** A05 프로젝트 만들기. 만들면 기획 문서 다섯 개가 함께 생긴다(명세 C-1) */
export function CreateProjectPage({ ws, onCreated }: CreateProjectPageProps) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  /** 서버 오류는 그 키를 보낸 때의 것이라, 키를 고치면 지우고 형식 안내로 돌아간다 */
  const [submittedKey, setSubmittedKey] = useState<string>();
  const done = useCallback(() => onCreated(key), [onCreated, key]);
  const action = useAction(done);
  const trimmed = name.trim();
  const keyValid = isValidProjectKey(key);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedKey(key);
    void action.run(() => projectApi.create(ws, { name: trimmed, key }));
  };

  return (
    <AuthCard title="프로젝트 만들기">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label="이름"
          size="lg"
          value={name}
          maxLength={PROJECT_NAME_MAX}
          onChange={(event) => setName(event.target.value)}
        />
        <Input
          label="키"
          size="lg"
          value={key}
          suffix={firstIssueLabel(key)}
          help={key && !keyValid ? KEY_RULE : undefined}
          error={key === submittedKey ? action.message : undefined}
          onChange={(event) => setKey(normalizeKeyInput(event.target.value))}
        />
        <Button
          type="submit"
          size="lg"
          disabled={action.busy || !trimmed || !keyValid}
        >
          만들기
        </Button>
      </form>
    </AuthCard>
  );
}
