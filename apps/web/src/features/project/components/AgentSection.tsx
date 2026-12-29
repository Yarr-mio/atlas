import type { PlanningWritePolicy, Project } from '@polaris/schema';
import { projectApi } from '@/features/project/api/api';
import { useAction } from '@/shared/use-action';
import { Button, Card, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

interface PolicyOption {
  value: PlanningWritePolicy;
  label: string;
  description: string;
}

const POLICY_OPTIONS: readonly PolicyOption[] = [
  {
    value: 'propose_all',
    label: '모두 제안',
    description: '생성·수정·삭제 모두 팀원의 수락을 거칩니다.',
  },
  {
    value: 'propose_edits',
    label: '수정만 제안',
    description:
      '새로 더하거나 빈 곳을 채우면 바로 반영되고, 있던 내용 수정·삭제는 제안으로 올라갑니다.',
  },
  {
    value: 'propose_creates',
    label: '생성만 제안',
    description:
      '새로 더하거나 빈 곳을 채우면 제안으로 올라가고, 있던 내용 수정·삭제는 바로 반영됩니다.',
  },
  {
    value: 'direct_all',
    label: '모두 바로 반영',
    description: '생성·수정·삭제 모두 승인 없이 문서에 바로 반영됩니다.',
  },
];

const AGENT_POLICY_LABEL = '기획 문서 AI 반영 정책';
const RECOVERY_CAPTION = '바로 반영된 변경은 문서 이력에서 되돌릴 수 있습니다.';

function PolicySegment({
  currentPolicy,
  busy,
  onSelect,
}: {
  currentPolicy: PlanningWritePolicy;
  busy: boolean;
  onSelect: (policy: PlanningWritePolicy) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={AGENT_POLICY_LABEL}
      className="inline-flex w-fit flex-wrap rounded-control border border-border bg-surface-subtle p-1"
    >
      {POLICY_OPTIONS.map((option) => {
        const selected = option.value === currentPolicy;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={busy}
            onClick={() => {
              if (!selected) {
                onSelect(option.value);
              }
            }}
            className={cx(
              'rounded-sm px-3 py-1.5 text-body-sm font-medium transition-colors',
              selected
                ? 'bg-surface text-text-accent shadow-xs'
                : 'text-text-secondary hover:text-text',
              busy && 'opacity-60',
              FOCUS_RING,
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export interface AgentSectionProps {
  ws: string;
  project: Project;
  onSaved: () => void;
  onConnectAi?: () => void;
}

/** F08 에이전트: 기획 문서 AI 반영 정책 4단 세그먼트. 바꾸면 바로 저장한다 */
export function AgentSection({
  ws,
  project,
  onSaved,
  onConnectAi,
}: AgentSectionProps) {
  const action = useAction(onSaved);
  const currentPolicy = project.agentPlanningWritePolicy;
  const currentOption =
    POLICY_OPTIONS.find((option) => option.value === currentPolicy) ??
    POLICY_OPTIONS[1]!;

  return (
    <Card title="에이전트">
      <div className="flex flex-col gap-2">
        <span className="text-body font-medium text-text">
          {AGENT_POLICY_LABEL}
        </span>
        <PolicySegment
          currentPolicy={currentPolicy}
          busy={action.busy}
          onSelect={(policy) =>
            void action.run(() =>
              projectApi.update(ws, project.key, {
                agentPlanningWritePolicy: policy,
              }),
            )
          }
        />
        <p className="text-caption text-text-secondary">
          {currentOption.description}
        </p>
        <p className="text-caption text-text-tertiary">{RECOVERY_CAPTION}</p>
      </div>
      {onConnectAi && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-subtle bg-surface-subtle px-3 py-2.5">
          <p className="text-caption text-text-secondary">
            이 프로젝트의 정책은 연결된 AI 도구(OAuth · PAT)에 즉시 적용됩니다.
          </p>
          <Button variant="secondary" size="sm" onClick={onConnectAi}>
            내 AI 도구 연결하기
          </Button>
        </div>
      )}
      {action.message && (
        <p role="alert" className="text-caption text-text-danger">
          {action.message}
        </p>
      )}
    </Card>
  );
}
