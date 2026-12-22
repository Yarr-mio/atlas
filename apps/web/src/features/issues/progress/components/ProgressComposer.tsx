import { type IssueDetail, PostableStatusKind } from '@polaris/schema';
import { type FormEvent, useState } from 'react';
import { HandoffDialog } from '@/features/issues/progress/components/HandoffDialog';
import { usePostStatusUpdate } from '@/features/issues/progress/hooks/use-progress';
import {
  COMMENT_KIND,
  COMPOSER_KIND_LABEL,
  COMPOSER_KINDS,
  type ComposerKind,
} from '@/features/issues/progress/lib/kinds';
import { errorMessage } from '@/shared/api-client';
import { Button, Input, Select } from '@/ui';

const POST_FAILED = '기록을 남기지 못했습니다.';

export interface ProgressComposerProps {
  ws: string;
  projectKey: string;
  issue: IssueDetail;
  /** 댓글로 고르면 부른다(댓글 저장은 이슈 상세 W13-02). 없으면 댓글 종류를 보이지 않는다 */
  onComment?: (text: string) => Promise<void>;
}

function kindOptions(withComment: boolean) {
  return COMPOSER_KINDS.filter(
    (kind) => withComment || kind !== COMMENT_KIND,
  ).map((kind) => ({ value: kind, label: COMPOSER_KIND_LABEL[kind] }));
}

/** 입력칸 상태와 보내기: 인계는 창을 열고, 댓글은 onComment, 나머지는 진행 기록 */
function useComposer({
  ws,
  projectKey,
  issue,
  onComment,
}: ProgressComposerProps) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<ComposerKind>(
    PostableStatusKind.enum.progress,
  );
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const post = usePostStatusUpdate({ ws, projectKey, number: issue.number });
  const send = async (summary: string) => {
    if (kind === COMMENT_KIND) {
      await onComment?.(summary);
      return;
    }
    const result = await post.mutateAsync({ kind, summary });
    if (result.otherClaim) {
      setNotice(`${result.otherClaim.name}님이 작업 중입니다.`);
    }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (kind === PostableStatusKind.enum.handoff) {
      setHandoffOpen(true);
      return;
    }
    const summary = text.trim();
    if (summary === '' || post.isPending) {
      return;
    }
    setNotice(undefined);
    try {
      await send(summary);
      setText('');
    } catch (cause) {
      setNotice(errorMessage(cause, POST_FAILED));
    }
  };
  const closeHandoff = () => {
    setHandoffOpen(false);
    setText('');
  };
  return {
    text,
    setText,
    kind,
    setKind,
    notice,
    submit,
    handoffOpen,
    closeHandoff,
    pending: post.isPending,
  };
}

/** 타임라인 아래 입력칸(E04): 글 + 종류(진척 · 막힘 · 인계 · 종료 · 댓글) + 기록. 인계는 인계 창(E05)을 연다 */
export function ProgressComposer(props: ProgressComposerProps) {
  const c = useComposer(props);
  return (
    <>
      <form
        onSubmit={(event) => void c.submit(event)}
        className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3"
      >
        <div className="flex items-center gap-2">
          <Input
            aria-label="진행 기록"
            placeholder="진행 기록 남기기…"
            className="flex-1"
            value={c.text}
            onChange={(event) => c.setText(event.currentTarget.value)}
          />
          <Select
            label="기록 종류"
            hideLabel
            className="w-fit"
            value={c.kind}
            options={kindOptions(props.onComment !== undefined)}
            onChange={c.setKind}
          />
          <Button type="submit" disabled={c.pending}>
            기록
          </Button>
        </div>
        {c.notice && (
          <p role="status" className="text-body-sm text-text-secondary">
            {c.notice}
          </p>
        )}
      </form>
      {c.handoffOpen && (
        <HandoffDialog
          ws={props.ws}
          projectKey={props.projectKey}
          issue={props.issue}
          open
          initialNext={c.text.trim()}
          onClose={c.closeHandoff}
        />
      )}
    </>
  );
}
