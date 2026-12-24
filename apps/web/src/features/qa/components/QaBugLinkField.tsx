import {
  DevDocExternalLinkKind,
  parseGitHubLink,
  QaBugLinkKind,
  QaTcRowLinkKind,
  type QaTcRowLink,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { QaBugTcAdd } from '@/features/qa/components/QaBugTcAdd';
import { QaPickChip } from '@/features/qa/components/QaPickChip';
import { QaTcLinkAddForm } from '@/features/qa/components/QaTcLinkAddForm';
import type { QaBugFormLink } from '@/features/qa/lib/bug-form';
import { Button, Input, Popover } from '@/ui';

function tcKey(link: QaBugFormLink): string {
  if (link.input.kind === QaBugLinkKind.enum.tc) {
    return `tc:${link.input.sheetId}:${link.input.rowId}`;
  }
  if (link.input.kind === QaBugLinkKind.enum.planning) {
    return `planning:${link.input.anchor.documentId}:${link.input.anchor.itemKey}`;
  }
  if (link.input.kind === QaBugLinkKind.enum.dev_doc) {
    return `doc:${link.input.devDocId}`;
  }
  if (link.input.kind === QaBugLinkKind.enum.branch) {
    return `branch:${link.input.devBranchId}`;
  }
  return `pr:${link.input.url}`;
}

function fromTcLink(link: QaTcRowLink, label: string): QaBugFormLink {
  if (link.kind === QaTcRowLinkKind.planning) {
    return {
      key: `planning:${link.documentId}:${link.itemKey}`,
      label,
      input: {
        kind: QaBugLinkKind.enum.planning,
        anchor: { documentId: link.documentId, itemKey: link.itemKey },
      },
    };
  }
  if (link.kind === QaTcRowLinkKind.devDoc) {
    return {
      key: `doc:${link.devDocId}`,
      label,
      input: { kind: QaBugLinkKind.enum.dev_doc, devDocId: link.devDocId },
    };
  }
  return {
    key: `branch:${link.devBranchId}`,
    label,
    input: { kind: QaBugLinkKind.enum.branch, devBranchId: link.devBranchId },
  };
}

function hiddenKeys(value: readonly QaBugFormLink[]): Set<string> {
  return new Set(
    value.flatMap((item) => {
      if (item.input.kind === QaBugLinkKind.enum.planning) {
        return [`${item.input.anchor.documentId}:${item.input.anchor.itemKey}`];
      }
      if (item.input.kind === QaBugLinkKind.enum.dev_doc) {
        return [item.input.devDocId];
      }
      if (item.input.kind === QaBugLinkKind.enum.branch) {
        return [item.input.devBranchId];
      }
      return [];
    }),
  );
}

function GitHubAdd({ onAdd }: { onAdd: (link: QaBugFormLink) => void }) {
  const [url, setUrl] = useState('');
  return (
    <Popover
      label="GitHub PR"
      trigger={(props) => (
        <Button variant="ghost" size="sm" {...props}>
          GitHub PR
        </Button>
      )}
    >
      <form
        className="flex w-64 flex-col gap-2 p-2"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = parseGitHubLink(url);
          if (
            !parsed ||
            parsed.kind !== DevDocExternalLinkKind.enum.github_pr
          ) {
            return;
          }
          onAdd({
            key: `pr:${parsed.url}`,
            label: `PR #${parsed.number}`,
            input: { kind: QaBugLinkKind.enum.github_pr, url: parsed.url },
          });
          setUrl('');
        }}
      >
        <Input
          aria-label="GitHub PR 주소"
          placeholder="GitHub PR 주소"
          value={url}
          onChange={(event) => setUrl(event.currentTarget.value)}
        />
        <Button type="submit" size="sm">
          연결
        </Button>
      </form>
    </Popover>
  );
}

function addUnique(
  value: readonly QaBugFormLink[],
  link: QaBugFormLink,
  onChange: (next: QaBugFormLink[]) => void,
) {
  if (!value.some((item) => tcKey(item) === tcKey(link))) {
    onChange([...value, link]);
  }
}

function LinkAddPanel({
  ws,
  projectKey,
  projectId,
  value,
  onChange,
  onCancel,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  value: readonly QaBugFormLink[];
  onChange: (next: QaBugFormLink[]) => void;
  onCancel: () => void;
}) {
  return (
    <>
      <GitHubAdd onAdd={(link) => addUnique(value, link, onChange)} />
      <QaBugTcAdd
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        hidden={
          new Set(
            value.flatMap((item) =>
              item.input.kind === QaBugLinkKind.enum.tc
                ? [`${item.input.sheetId}:${item.input.rowId}`]
                : [],
            ),
          )
        }
        onAdd={(link) => addUnique(value, link, onChange)}
      />
      <QaTcLinkAddForm
        ws={ws}
        projectKey={projectKey}
        hidden={hiddenKeys(value)}
        onCancel={onCancel}
        onPick={(link, label) => {
          addUnique(value, fromTcLink(link, label), onChange);
          onCancel();
        }}
      />
    </>
  );
}

/** 리포트 연결과 추가 */
export function QaBugLinkField({
  ws,
  projectKey,
  projectId,
  value,
  onChange,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  value: readonly QaBugFormLink[];
  onChange: (next: QaBugFormLink[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">연결</span>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((item) => (
          <QaPickChip
            key={tcKey(item)}
            label={item.label}
            removeLabel={`${item.label} 연결에서 빼기`}
            onRemove={() =>
              onChange(value.filter((link) => tcKey(link) !== tcKey(item)))
            }
          />
        ))}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setAdding((open) => !open)}
        >
          <Plus aria-hidden />
          추가
        </Button>
      </div>
      {adding && (
        <LinkAddPanel
          ws={ws}
          projectKey={projectKey}
          projectId={projectId}
          value={value}
          onChange={onChange}
          onCancel={() => setAdding(false)}
        />
      )}
    </div>
  );
}
