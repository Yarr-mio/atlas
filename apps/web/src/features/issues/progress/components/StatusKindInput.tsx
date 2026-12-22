import type { PostableStatusKind } from '@polaris/schema';
import { type FormEvent, type ReactNode, useState } from 'react';
import { usePostStatusUpdate } from '@/features/issues/progress/hooks/use-progress';
import type { IssueTarget } from '@/features/issues/lib/links';
import { errorMessage } from '@/shared/api-client';
import { Button, Input } from '@/ui';

const POST_FAILED = '기록을 남기지 못했습니다.';

export interface StatusKindInputProps {
  issue: IssueTarget;
  kindPicker: ReactNode;
  kind: PostableStatusKind;
}

/** 입력칸의 진척 · 막힘 · 종료: 한 줄 글 + 종류 + `기록`. 다른 사람이 점유 중이면 막지 않고 알린다 */
export function StatusKindInput({
  issue,
  kindPicker,
  kind,
}: StatusKindInputProps) {
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<string>();
  const post = usePostStatusUpdate(issue);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const summary = text.trim();
    if (summary === '' || post.isPending) {
      return;
    }
    setNotice(undefined);
    post.mutate(
      { kind, summary },
      {
        onSuccess: ({ otherClaim }) => {
          setText('');
          if (otherClaim) {
            setNotice(`${otherClaim.name}님이 작업 중입니다.`);
          }
        },
        onError: (cause) => setNotice(errorMessage(cause, POST_FAILED)),
      },
    );
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Input
          aria-label="진행 기록"
          placeholder="진행 기록 남기기…"
          className="flex-1"
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
        />
        {kindPicker}
        <Button type="submit" disabled={post.isPending}>
          기록
        </Button>
      </div>
      {notice && (
        <p role="status" className="text-body-sm text-text-secondary">
          {notice}
        </p>
      )}
    </form>
  );
}
