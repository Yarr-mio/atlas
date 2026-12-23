import {
  DevDocExternalLinkKind,
  parseGitHubLink,
  QaBugLinkKind,
  type QaBugFixLinkInput,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, Input, Popover } from '@/ui';

function linkKey(link: QaBugFixLinkInput): string {
  return link.kind === QaBugLinkKind.enum.branch ? link.devBranchId : link.url;
}

function linkLabel(
  link: QaBugFixLinkInput,
  branches: readonly { id: string; name: string }[],
): string {
  if (link.kind === QaBugLinkKind.enum.branch) {
    return (
      branches.find((item) => item.id === link.devBranchId)?.name ?? '브랜치'
    );
  }
  const parsed = parseGitHubLink(link.url);
  return parsed ? `PR #${parsed.number}` : link.url;
}

function addLink(
  links: readonly QaBugFixLinkInput[],
  next: QaBugFixLinkInput,
  onLinks: (links: QaBugFixLinkInput[]) => void,
) {
  if (!links.some((item) => linkKey(item) === linkKey(next))) {
    onLinks([...links, next]);
  }
}

/** 수정함 연결 칩과 추가 */
export function QaBugFixLinkAdd({
  branches,
  links,
  onLinks,
}: {
  branches: readonly { id: string; name: string }[];
  links: readonly QaBugFixLinkInput[];
  onLinks: (links: QaBugFixLinkInput[]) => void;
}) {
  const [pr, setPr] = useState('');
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body-sm font-medium text-text">연결</p>
      <div className="flex flex-wrap items-center gap-2">
        {links.map((link) => (
          <span
            key={linkKey(link)}
            className="rounded-sm bg-surface-muted px-2 py-0.5 text-body-sm"
          >
            {linkLabel(link, branches)}
          </span>
        ))}
        <Popover
          label="연결 추가"
          trigger={(props) => (
            <Button variant="secondary" size="sm" {...props}>
              <Plus aria-hidden />
              추가
            </Button>
          )}
        >
          {(close) => (
            <FixLinkPanel
              branches={branches}
              links={links}
              pr={pr}
              onPr={setPr}
              onLinks={onLinks}
              onClose={close}
            />
          )}
        </Popover>
      </div>
    </div>
  );
}

function addPr(input: {
  pr: string;
  links: readonly QaBugFixLinkInput[];
  onPr: (value: string) => void;
  onLinks: (links: QaBugFixLinkInput[]) => void;
  onClose: () => void;
}) {
  const parsed = parseGitHubLink(input.pr);
  if (!parsed || parsed.kind !== DevDocExternalLinkKind.enum.github_pr) {
    return;
  }
  addLink(
    input.links,
    { kind: QaBugLinkKind.enum.github_pr, url: parsed.url },
    input.onLinks,
  );
  input.onPr('');
  input.onClose();
}

function FixLinkPanel({
  branches,
  links,
  pr,
  onPr,
  onLinks,
  onClose,
}: {
  branches: readonly { id: string; name: string }[];
  links: readonly QaBugFixLinkInput[];
  pr: string;
  onPr: (value: string) => void;
  onLinks: (links: QaBugFixLinkInput[]) => void;
  onClose: () => void;
}) {
  return (
    <div className="flex w-64 flex-col gap-2 p-2">
      {branches.map((branch) => (
        <Button
          key={branch.id}
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => {
            addLink(
              links,
              { kind: QaBugLinkKind.enum.branch, devBranchId: branch.id },
              onLinks,
            );
            onClose();
          }}
        >
          {branch.name}
        </Button>
      ))}
      <Input
        aria-label="GitHub PR 주소"
        placeholder="GitHub PR 주소"
        value={pr}
        onChange={(event) => onPr(event.currentTarget.value)}
      />
      <Button
        size="sm"
        onClick={() => addPr({ pr, links, onPr, onLinks, onClose })}
      >
        연결
      </Button>
    </div>
  );
}
