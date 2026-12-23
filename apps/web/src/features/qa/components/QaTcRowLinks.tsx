import {
  QaTcRowLinkKind,
  type DevDocTree,
  type QaTcRowLink,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDevDocTree } from '@/features/dev-docs';
import { QaPickChip } from '@/features/qa/components/QaPickChip';
import { QaTcLinkAddForm } from '@/features/qa/components/QaTcLinkAddForm';
import { useQaTargetSearch } from '@/features/qa/hooks/use-qa-target-search';
import { Button } from '@/ui';

function linkKey(link: QaTcRowLink): string {
  if (link.kind === QaTcRowLinkKind.planning) {
    return `${link.documentId}:${link.itemKey}`;
  }
  if (link.kind === QaTcRowLinkKind.devDoc) {
    return link.devDocId;
  }
  return link.devBranchId;
}

function linkLabel(link: QaTcRowLink): string {
  if (link.kind === QaTcRowLinkKind.planning) {
    return '기획 항목';
  }
  if (link.kind === QaTcRowLinkKind.devDoc) {
    return '개발 문서';
  }
  return '개발 브랜치';
}

function linkNames(
  targets: { documentId: string; itemKey: string; label: string }[],
  tree: DevDocTree | undefined,
): Map<string, string> {
  const names = new Map<string, string>();
  for (const item of targets) {
    names.set(`${item.documentId}:${item.itemKey}`, item.label);
  }
  for (const doc of tree?.common ?? []) {
    names.set(doc.id, doc.title);
  }
  for (const branch of tree?.branches ?? []) {
    names.set(branch.id, branch.name);
    for (const doc of branch.docs) {
      names.set(doc.id, doc.title);
    }
  }
  return names;
}

function LinkAddButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="self-start"
      leadingIcon={<Plus aria-hidden />}
      onClick={onClick}
    >
      연결 추가
    </Button>
  );
}

function LinkChips({
  links,
  names,
  readOnly,
  onChange,
}: {
  links: readonly QaTcRowLink[];
  names: Map<string, string>;
  readOnly: boolean;
  onChange: (links: QaTcRowLink[]) => void;
}) {
  return (
    <>
      {links.map((link) => {
        const label = names.get(linkKey(link)) ?? linkLabel(link);
        return (
          <QaPickChip
            key={linkKey(link)}
            label={label}
            removeLabel={`${label} 빼기`}
            onRemove={() => {
              if (!readOnly) {
                onChange(
                  links.filter((item) => linkKey(item) !== linkKey(link)),
                );
              }
            }}
          />
        );
      })}
    </>
  );
}

export function QaTcRowLinks({
  ws,
  projectKey,
  links,
  readOnly,
  onChange,
}: {
  ws: string;
  projectKey: string;
  links: readonly QaTcRowLink[];
  readOnly: boolean;
  onChange: (links: QaTcRowLink[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const targets = useQaTargetSearch({
    ws,
    projectKey,
    q: '',
    kind: null,
    enabled: links.length > 0,
  });
  const tree = useDevDocTree(ws, projectKey);
  const names = linkNames(targets.data?.items ?? [], tree.data);
  const hidden = useMemo(() => new Set(links.map(linkKey)), [links]);
  const add = (link: QaTcRowLink, _label?: string) => {
    if (links.some((item) => linkKey(item) === linkKey(link))) {
      return;
    }
    onChange([...links, link]);
    setAdding(false);
  };
  return (
    <LinkSection
      ws={ws}
      projectKey={projectKey}
      links={links}
      names={names}
      hidden={hidden}
      readOnly={readOnly}
      adding={adding}
      onAdd={add}
      onAdding={setAdding}
      onChange={onChange}
    />
  );
}

function LinkSection({
  ws,
  projectKey,
  links,
  names,
  hidden,
  readOnly,
  adding,
  onAdd,
  onAdding,
  onChange,
}: {
  ws: string;
  projectKey: string;
  links: readonly QaTcRowLink[];
  names: Map<string, string>;
  hidden: ReadonlySet<string>;
  readOnly: boolean;
  adding: boolean;
  onAdd: (link: QaTcRowLink, label?: string) => void;
  onAdding: (adding: boolean) => void;
  onChange: (links: QaTcRowLink[]) => void;
}) {
  const linked = links.length > 0;
  return (
    <section className="flex flex-col gap-2 px-4 py-3">
      {linked && (
        <h3 className="text-caption font-medium text-text-secondary">연결</h3>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {linked && (
          <LinkChips
            links={links}
            names={names}
            readOnly={readOnly}
            onChange={onChange}
          />
        )}
        {!readOnly && !adding && (
          <LinkAddButton onClick={() => onAdding(true)} />
        )}
      </div>
      {!readOnly && adding && (
        <QaTcLinkAddForm
          ws={ws}
          projectKey={projectKey}
          hidden={hidden}
          onPick={onAdd}
          onCancel={() => onAdding(false)}
        />
      )}
    </section>
  );
}
