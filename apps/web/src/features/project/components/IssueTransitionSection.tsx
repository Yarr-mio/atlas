import { useRepositories } from '@/features/dev-docs';
import { projectApi } from '@/features/project/api/api';
import { Switch } from '@/features/project/components/Switch';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';
import { Card } from '@/ui';

const SWITCH_LABEL = 'GitHub에 맞춰 이슈 상태 바꾸기';
const RULES = [
  '브랜치 생성 → in_progress',
  'PR 열림 → in_review',
  '연결된 PR이 모두 머지 → done',
] as const;
const CAPTION =
  'App을 설치한 레포에만 적용합니다. 상태는 앞으로만 바뀌고, 완료 · 취소된 이슈는 그대로 둡니다.';

export interface IssueTransitionSectionProps {
  ws: string;
  projectKey: string;
}

/** F09 자동 상태 전환(I-8): 켜고 끄면 바로 저장한다. 서버에 GitHub App 설정이 없으면 보이지 않는다 */
export function IssueTransitionSection({
  ws,
  projectKey,
}: IssueTransitionSectionProps) {
  const app = useRepositories(ws, projectKey).data?.githubApp;
  const invalidate = useInvalidate();
  const action = useAction(() => invalidate(wsKeys.repositories(ws)));
  if (!app) {
    return null;
  }
  return (
    <Card title="자동 상태 전환">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-body font-medium text-text">
            {SWITCH_LABEL}
          </span>
          <ul className="flex flex-col text-body-sm text-text-secondary">
            {RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <p className="text-caption text-text-tertiary">{CAPTION}</p>
        </div>
        <Switch
          label={SWITCH_LABEL}
          checked={app.issueAutoTransition}
          disabled={action.busy}
          onChange={(issueAutoTransition) =>
            void action.run(() =>
              projectApi.update(ws, projectKey, { issueAutoTransition }),
            )
          }
        />
      </div>
      {action.message && (
        <p role="alert" className="text-caption text-text-danger">
          {action.message}
        </p>
      )}
    </Card>
  );
}
