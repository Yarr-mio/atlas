import { AGENT_GUIDE_MAX } from '@polaris/schema';
import { useCallback, useState } from 'react';
import { Button } from '@/ui';
import { workspaceApi } from '@/features/workspace-settings/api';
import { useAction } from '@/shared/use-action';
import { useResource } from '@/shared/use-resource';

export interface AgentGuideEditorProps {
  saved: string;
  editable: boolean;
  busy?: boolean;
  message?: string;
  onSave: (content: string) => void;
}

const NUMBER_FORMAT = new Intl.NumberFormat('ko-KR');

/** F06 에이전트 지침: Markdown 하나, 저장 버튼으로 저장. 팀원은 읽기만 */
export function AgentGuideEditor({
  saved,
  editable,
  busy,
  message,
  onSave,
}: AgentGuideEditorProps) {
  const [draft, setDraft] = useState(saved);
  const dirty = draft !== saved;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-h3 font-semibold text-text">
          에이전트 지침
        </h2>
        {editable && (
          <>
            <Button
              variant="secondary"
              disabled={!dirty || busy}
              onClick={() => setDraft(saved)}
            >
              변경 취소
            </Button>
            <Button disabled={!dirty || busy} onClick={() => onSave(draft)}>
              저장
            </Button>
          </>
        )}
      </div>
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
      <div className="flex flex-col rounded-card border border-border bg-surface focus-within:border-border-focus focus-within:shadow-focus">
        <textarea
          aria-label="에이전트 지침"
          value={draft}
          readOnly={!editable}
          maxLength={AGENT_GUIDE_MAX}
          onChange={(event) => setDraft(event.target.value)}
          className="min-h-80 resize-y bg-transparent p-4 font-mono text-body-sm text-text outline-none"
        />
        <span className="self-end px-4 pb-3 text-caption text-text-tertiary">
          {NUMBER_FORMAT.format(draft.length)} /{' '}
          {NUMBER_FORMAT.format(AGENT_GUIDE_MAX)}자
        </span>
      </div>
    </section>
  );
}

export interface AgentGuideSectionProps {
  ws: string;
  editable: boolean;
}

export function AgentGuideSection({ ws, editable }: AgentGuideSectionProps) {
  const load = useCallback(() => workspaceApi.agentGuide(ws), [ws]);
  const guide = useResource(load);
  const action = useAction(guide.reload);
  if (!guide.data) {
    return null;
  }
  return (
    <AgentGuideEditor
      key={guide.data.updatedAt ?? ''}
      saved={guide.data.content}
      editable={editable}
      busy={action.busy}
      message={action.message}
      onSave={(content) =>
        void action.run(() => workspaceApi.saveAgentGuide(ws, content))
      }
    />
  );
}
