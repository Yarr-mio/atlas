import type { IssueLink } from '@polaris/schema';
import { X } from 'lucide-react';
import { LinkAdder } from '@/features/issues/detail/components/LinkAdder';
import { LinkName } from '@/features/issues/detail/components/LinkName';
import { useIssueLinkEdits } from '@/features/issues/detail/hooks/use-issue-links';
import type { IssueTarget } from '@/features/issues/lib/links';
import { errorMessage } from '@/shared/api-client';
import { IconButton } from '@/ui';

const EMPTY = '이은 것이 없습니다.';
const AUTO = '이름에 이슈 키가 있어 자동으로 이었습니다';
const ADD_FAILED = '잇지 못했습니다.';

export interface IssueLinksTabProps {
  target: IssueTarget;
  links: readonly IssueLink[];
}

function linkLabel(link: IssueLink): string {
  if ('title' in link) {
    return link.title;
  }
  return 'name' in link ? link.name : link.target.label;
}

/** E04 연결 탭: 브랜치 폴더 · 개발 문서 · 기획 · GitHub PR/이슈. 떼기(×)와 연결 추가 */
export function IssueLinksTab({ target, links }: IssueLinksTabProps) {
  const { add, remove } = useIssueLinkEdits(target);
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      {links.length === 0 ? (
        <p className="text-body-sm text-text-tertiary">{EMPTY}</p>
      ) : (
        <ul aria-label="연결" className="flex flex-col gap-1.5">
          {links.map((link) => (
            <li
              key={link.id}
              className="flex items-center gap-1.5 text-body-sm"
              title={'auto' in link && link.auto ? AUTO : undefined}
            >
              <span className="min-w-0 flex-1">
                <LinkName target={target} link={link} />
              </span>
              <IconButton
                label={`${linkLabel(link)} 떼기`}
                icon={<X aria-hidden />}
                variant="ghost"
                size="sm"
                onClick={() => remove.mutate(link.id)}
              />
            </li>
          ))}
        </ul>
      )}
      <LinkAdder target={target} onAdd={(link) => add.mutate(link)} />
      {add.isError && (
        <p role="alert" className="text-caption text-text-danger">
          {errorMessage(add.error, ADD_FAILED)}
        </p>
      )}
    </div>
  );
}
