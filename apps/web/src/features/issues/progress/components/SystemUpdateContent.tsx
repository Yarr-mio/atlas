import {
  IssueStatus,
  parseGitHubLink,
  type StatusUpdateItem,
  StatusUpdateLinkKind,
} from '@polaris/schema';

/** 상태는 영어로 보여, 읽는 소리에 받침이 있는 done만 `으로`다 */
function towards(status: IssueStatus): string {
  return `${status}${status === IssueStatus.enum.done ? '으로' : '로'}`;
}

function pullRequestUrl({ links }: StatusUpdateItem): string | undefined {
  return links.flatMap((link) =>
    link.kind === StatusUpdateLinkKind.Text && parseGitHubLink(link.text)
      ? [link.text]
      : [],
  )[0];
}

/** GitHub 이벤트로 남은 기록(E06): `PR #42 열림 → 상태 in_progress에서 in_review로 자동 전환` */
export function SystemUpdateContent({ update }: { update: StatusUpdateItem }) {
  const { summary, statusFrom, statusTo } = update;
  const url = pullRequestUrl(update);
  return (
    <p className="text-body text-text">
      {url === undefined ? (
        summary
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-text-accent hover:underline"
        >
          {summary}
        </a>
      )}
      {statusFrom !== null &&
        statusTo !== null &&
        ` → 상태 ${statusFrom}에서 ${towards(statusTo)} 자동 전환`}
    </p>
  );
}
