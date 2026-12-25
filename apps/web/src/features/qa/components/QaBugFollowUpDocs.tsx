import {
  QaBugLinkKind,
  type DevDocTree,
  type QaBugDetail,
  type QaBugLink,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useDevDocTree } from '@/features/dev-docs';
import { useQaBugKindActions } from '@/features/qa/hooks/use-qa-bug-kind-actions';
import { bugReadOnly } from '@/features/qa/lib/bug-work';
import { errorMessage } from '@/shared/api-client';
import { Button, Input, Popover } from '@/ui';

const SAVE_FAILED = '후속 절차 문서를 저장하지 못했습니다.';

type DocLink = Extract<QaBugLink, { kind: 'dev_doc' }>;

function docLinksOf(item: QaBugDetail): DocLink[] {
  return item.links.filter(
    (link): link is DocLink => link.kind === QaBugLinkKind.enum.dev_doc,
  );
}

function docOptions(tree: DevDocTree | undefined, linked: readonly DocLink[]) {
  const docs = [
    ...(tree?.common ?? []),
    ...(tree?.branches ?? []).flatMap((branch) => branch.docs),
  ];
  return docs.filter(({ id }) => !linked.some((link) => link.devDocId === id));
}

/** 장애 후속 절차의 개발 문서 연결, 보기만 가능한 리포트는 이동만 허용 */
export function QaBugFollowUpDocs({
  item,
  ws,
  projectKey,
  projectId,
}: {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
}) {
  const { followUpDocs } = useQaBugKindActions({
    ws,
    projectKey,
    projectId,
    bugId: item.id,
  });
  const links = docLinksOf(item);
  const readOnly = bugReadOnly(item);
  const ids = links.map(({ devDocId }) => devDocId);
  return (
    <div className="flex flex-col items-start gap-1.5">
      {links.map((link) => (
        <LinkedDoc
          key={link.id}
          ws={ws}
          projectKey={projectKey}
          link={link}
          readOnly={readOnly}
          busy={followUpDocs.isPending}
          onRemove={() =>
            followUpDocs.mutate({
              devDocIds: ids.filter((id) => id !== link.devDocId),
            })
          }
        />
      ))}
      {!readOnly && (
        <DocPopover
          ws={ws}
          projectKey={projectKey}
          linked={links}
          busy={followUpDocs.isPending}
          onPick={(id) => followUpDocs.mutate({ devDocIds: [...ids, id] })}
        />
      )}
      {followUpDocs.isError && (
        <p role="alert" className="text-body-sm text-text-danger">
          {errorMessage(followUpDocs.error, SAVE_FAILED)}
        </p>
      )}
    </div>
  );
}

function LinkedDoc({
  ws,
  projectKey,
  link,
  readOnly,
  busy,
  onRemove,
}: {
  ws: string;
  projectKey: string;
  link: DocLink;
  readOnly: boolean;
  busy: boolean;
  onRemove: () => void;
}) {
  return (
    <span className="flex max-w-full items-center gap-1">
      <Link
        to="/w/$ws/p/$projectKey/docs/$devDocId"
        params={{ ws, projectKey, devDocId: link.devDocId }}
        className="truncate text-body-sm text-text-accent"
      >
        {link.label}
      </Link>
      {!readOnly && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${link.label} 연결에서 빼기`}
          disabled={busy}
          onClick={onRemove}
        >
          빼기
        </Button>
      )}
    </span>
  );
}

function DocPopover({
  busy,
  onPick,
  ...picker
}: {
  ws: string;
  projectKey: string;
  linked: readonly DocLink[];
  busy: boolean;
  onPick: (devDocId: string) => void;
}) {
  return (
    <Popover
      label="후속 절차 문서"
      trigger={(props) => (
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Plus aria-hidden />}
          disabled={busy}
          {...props}
        >
          문서 연결
        </Button>
      )}
    >
      {(close) => (
        <DocPicker
          {...picker}
          onPick={(id) => {
            onPick(id);
            close();
          }}
        />
      )}
    </Popover>
  );
}

function DocPicker({
  ws,
  projectKey,
  linked,
  onPick,
}: {
  ws: string;
  projectKey: string;
  linked: readonly DocLink[];
  onPick: (devDocId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const tree = useDevDocTree(ws, projectKey);
  const needle = query.trim().toLowerCase();
  const docs = docOptions(tree.data, linked).filter(({ title }) =>
    title.toLowerCase().includes(needle),
  );
  return (
    <div className="flex w-64 flex-col gap-2 p-2">
      <Input
        aria-label="문서 검색"
        placeholder="문서 검색"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <div className="flex max-h-64 flex-col overflow-auto">
        {docs.map((doc) => (
          <Button
            key={doc.id}
            variant="ghost"
            size="sm"
            className="shrink-0 justify-start"
            onClick={() => onPick(doc.id)}
          >
            {doc.title}
          </Button>
        ))}
        {docs.length === 0 && (
          <p className="px-2 py-1 text-caption text-text-tertiary">
            {tree.isPending ? '불러오는 중' : '찾는 문서가 없습니다'}
          </p>
        )}
      </div>
    </div>
  );
}
