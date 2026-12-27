import {
  type DevDocExternalLink,
  GITHUB_LINK_FORMAT_MESSAGE,
  parseGitHubLink,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';
import type { DocTarget } from '@/features/dev-docs/links/api/api';
import {
  useBacklinks,
  useExternalLinkEdits,
  useExternalLinks,
} from '@/features/dev-docs/links/hooks/use-dev-doc-links';
import {
  BACKLINK_VARIANT_LABEL,
  EXTERNAL_KIND_LABEL,
} from '@/features/dev-docs/links/lib/labels';
import { devDocLink } from '@/features/dev-docs/lib/links';
import { PullRequestBadge } from '@/shared/PullRequestBadge';
import { pullRequestName } from '@/shared/pull-request-name';
import { Badge, IconButton, Input } from '@/ui';

const ENTER = 'Enter';
const URL_LABEL = 'PR · 이슈 URL 붙이기';
const OTHER_REPOSITORY = '다른 레포';
const NO_BACKLINKS = '이 문서를 링크한 문서가 없습니다.';
const SECTION_TITLE = 'text-caption font-medium text-text-tertiary';

function ExternalLinkRow({
  link,
  onRemove,
}: {
  link: DevDocExternalLink;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center gap-1.5 text-body-sm">
      <Badge tone="neutral">{EXTERNAL_KIND_LABEL[link.kind]}</Badge>
      <a
        href={link.url}
        target="_blank"
        rel="noreferrer"
        className="min-w-0 flex-1 truncate text-text-accent hover:underline"
      >
        {pullRequestName(link.title, link.pullRequest)}
      </a>
      {link.pullRequest && <PullRequestBadge state={link.pullRequest.state} />}
      {link.otherRepository && (
        <Badge tone="warning" title="문서 레포와 다른 레포입니다">
          {OTHER_REPOSITORY}
        </Badge>
      )}
      <IconButton
        label={`${link.title} 떼기`}
        icon={<X aria-hidden />}
        variant="ghost"
        size="sm"
        onClick={onRemove}
      />
    </li>
  );
}

/** "PR · 이슈" 줄(D-6 1단계): URL을 붙이면 번호 · 레포를 읽어 두고 다른 레포면 경고만 한다 */
function ExternalLinks({ target }: { target: DocTarget }) {
  const { data } = useExternalLinks(target);
  const { add, remove } = useExternalLinkEdits(target);
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  const commit = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== ENTER || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    if (parseGitHubLink(draft) === null) {
      setInvalid(true);
      return;
    }
    add.mutate(draft);
    setDraft('');
    setInvalid(false);
  };
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={SECTION_TITLE}>PR · 이슈</h3>
      <ul className="flex flex-col gap-1">
        {data?.items.map((link) => (
          <ExternalLinkRow
            key={link.id}
            link={link}
            onRemove={() => remove.mutate(link.id)}
          />
        ))}
      </ul>
      <Input
        aria-label={URL_LABEL}
        placeholder={URL_LABEL}
        value={draft}
        error={invalid ? GITHUB_LINK_FORMAT_MESSAGE : undefined}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onKeyDown={commit}
      />
    </section>
  );
}

/** 백링크(D-5): 이 문서를 링크한 문서. 사람용 · AI용 링크를 문서 하나로 합쳐 보인다 */
function Backlinks({ target }: { target: DocTarget }) {
  const { data } = useBacklinks(target);
  const items = data?.items ?? [];
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={SECTION_TITLE}>백링크</h3>
      {items.length === 0 ? (
        <p className="text-body-sm text-text-tertiary">{NO_BACKLINKS}</p>
      ) : (
        <ul aria-label="백링크" className="flex flex-col gap-1">
          {items.map((item) => (
            <li
              key={item.devDocId}
              className="flex items-center gap-1.5 text-body-sm"
            >
              <Link
                {...devDocLink(target, item.devDocId)}
                className="min-w-0 flex-1 truncate text-text-accent hover:underline"
              >
                {item.fileName}
              </Link>
              {item.variants.map((variant) => (
                <Badge key={variant} tone="outline">
                  {BACKLINK_VARIANT_LABEL[variant]}
                </Badge>
              ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 속성 탭 아래: PR · 이슈(연결 절) */
export function DevDocLinkSections(target: DocTarget) {
  return (
    <div className="flex flex-col gap-5 border-t border-border-subtle px-4 py-4">
      <ExternalLinks target={target} />
    </div>
  );
}

/** 백링크 탭(D01 · D4): 이 문서를 링크한 문서 */
export function DevDocBacklinks(target: DocTarget) {
  return (
    <div className="px-4 py-4">
      <Backlinks target={target} />
    </div>
  );
}
