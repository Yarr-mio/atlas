import { ISSUE_BODY_MAX } from '@polaris/schema';
import { IssueBodyPreview } from '@/features/issues/detail/components/IssueBodyPreview';
import { TextConflict } from '@/features/issues/detail/components/TextConflict';
import type { TextField } from '@/features/issues/detail/hooks/use-text-field';
import type { IssuesParams } from '@/features/issues/lib/links';
import { Button, TextArea } from '@/ui';

const TITLE = '설명';
const EMPTY = '설명이 없습니다.';
const BODY_ROWS = 8;

export interface IssueBodyFieldProps {
  target: IssuesParams;
  body: string;
  field: TextField;
  busy: boolean;
}

/**
 * E04 설명: 본문은 RDB Markdown이라 실시간 공동 편집이 아니다. `고치기`를 누르면 글 칸에서 고치고 저장한다.
 * 볼 때는 Markdown을 꾸며 보여 준다
 */
export function IssueBodyField({
  target,
  body,
  field,
  busy,
}: IssueBodyFieldProps) {
  return (
    <section aria-label={TITLE} className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-semibold text-text">{TITLE}</h2>
        {!field.editing && (
          <Button variant="ghost" size="sm" onClick={field.start}>
            고치기
          </Button>
        )}
      </div>
      {field.editing ? (
        <div className="flex flex-col gap-2">
          <TextArea
            autoFocus
            aria-label={TITLE}
            rows={BODY_ROWS}
            value={field.draft ?? ''}
            maxLength={ISSUE_BODY_MAX}
            error={field.message ?? undefined}
            onChange={(event) => field.change(event.currentTarget.value)}
          />
          {field.conflict ? (
            <TextConflict
              current={field.conflict.bodyMd}
              busy={busy}
              onKeepMine={() => void field.keepMine()}
              onTakeCurrent={field.takeCurrent}
            />
          ) : (
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={field.cancel}>
                취소
              </Button>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => void field.submit()}
              >
                저장
              </Button>
            </div>
          )}
        </div>
      ) : body === '' ? (
        <p className="text-body text-text-tertiary">{EMPTY}</p>
      ) : (
        <IssueBodyPreview target={target} body={body} />
      )}
    </section>
  );
}
