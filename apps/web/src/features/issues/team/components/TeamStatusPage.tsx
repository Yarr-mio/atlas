import type { TeamStatusIssue } from '@polaris/schema';
import type { ReactNode } from 'react';
import type { IssuesParams } from '@/features/issues/lib/links';
import { TeamIssueRow } from '@/features/issues/team/components/TeamIssueRow';
import { useNow } from '@/features/issues/team/hooks/use-now';
import { useTeamStatus } from '@/features/issues/team/hooks/use-team-status';
import { Avatar, Skeleton } from '@/ui';

const TITLE = '팀 현황';
const UNASSIGNED = '담당 없음';
const NO_WORK = '진행 중인 이슈가 없습니다.';
const LOAD_FAILED = '팀 현황을 불러오지 못했습니다.';
const AVATAR_SIZE = 32;

export type TeamStatusPageProps = IssuesParams;

interface MemberCardProps {
  name: string;
  avatar: ReactNode;
  issues: TeamStatusIssue[];
  params: IssuesParams;
  now: Date;
}

/** 사람 한 명(또는 "담당 없음")의 카드: 왼쪽 사람, 오른쪽 진행 중 이슈들 */
function MemberCard({ name, avatar, issues, params, now }: MemberCardProps) {
  return (
    <section
      aria-label={name}
      className="flex gap-6 rounded-card border border-border-subtle bg-surface px-6 py-5"
    >
      <div className="flex w-40 shrink-0 items-start gap-3">
        {avatar}
        <h2 className="pt-1 text-body font-medium text-text">{name}</h2>
      </div>
      {issues.length === 0 ? (
        <p className="pt-1 text-body-sm text-text-tertiary">{NO_WORK}</p>
      ) : (
        <ul className="flex min-w-0 flex-1 flex-col gap-4">
          {issues.map((issue) => (
            <TeamIssueRow
              key={issue.id}
              params={params}
              issue={issue}
              now={now}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="불러오는 중"
      className="flex flex-col gap-3"
    >
      <Skeleton className="h-20 w-full rounded-card" />
      <Skeleton className="h-20 w-full rounded-card" />
    </div>
  );
}

/** E03 팀 현황(I-7): 팀원마다 진행 중 · 리뷰 중 이슈, 담당 없는 이슈는 맨 아래 */
export function TeamStatusPage(params: TeamStatusPageProps) {
  const { data, error } = useTeamStatus(params.ws, params.projectKey);
  const now = useNow();
  return (
    <section className="flex min-h-full flex-col bg-surface-subtle">
      <header className="border-b border-border-subtle bg-surface px-8 py-5">
        <h1 className="text-title font-semibold text-text">{TITLE}</h1>
      </header>
      <div className="flex flex-col gap-3 px-8 py-6">
        {error && (
          <p role="alert" className="text-body-sm text-text-danger">
            {LOAD_FAILED}
          </p>
        )}
        {!data && !error && <Loading />}
        {data?.members.map(({ user, issues }) => (
          <MemberCard
            key={user.userId}
            name={user.name}
            avatar={<Avatar aria-hidden name={user.name} size={AVATAR_SIZE} />}
            issues={issues}
            params={params}
            now={now}
          />
        ))}
        {data && data.unassigned.length > 0 && (
          <MemberCard
            name={UNASSIGNED}
            avatar={null}
            issues={data.unassigned}
            params={params}
            now={now}
          />
        )}
      </div>
    </section>
  );
}
