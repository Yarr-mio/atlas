import { useState } from 'react';
import type * as Y from 'yjs';
import {
  LinkPicker,
  type Picking,
} from '@/editors/links/components/LinkPicker';
import { DevDocName } from '@/editors/links/dev/components/DevDocName';
import { DevLinksProvider } from '@/editors/links/dev/components/DevLinksProvider';
import { OwnerField } from '@/editors/links/dev/components/OwnerField';
import { NO_DEV_DOCS_LABEL } from '@/editors/links/dev/components/StatusChips';
import {
  type DevItemView,
  type DevLinksValue,
  useDevLinks,
} from '@/editors/links/dev/hooks/dev-links-context';
import {
  devDocKey,
  type DevDocRowView,
} from '@/editors/links/dev/lib/dev-doc-rows';
import { useLinkWrites } from '@/editors/links/hooks/use-link-writes';
import { DEV_DOC_KIND } from '@/editors/links/lib/link-labels';
import type { UndoOrigin } from '@/shared/undo';

const TITLE = '개발';
const DEV_DOC_ONLY = [DEV_DOC_KIND] as const;

export interface DevSectionProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 화면(최상위 프레임) id */
  itemKey: string;
}

/** 머리 요약(C05-1) "담당 1 · 문서 2" */
function summaryOf({ assignee, docs }: DevItemView): string {
  return `담당 ${assignee ? 1 : 0} · 문서 ${docs.length}`;
}

function DevDocList({
  docs,
  onUnlink,
}: {
  docs: readonly DevDocRowView[];
  onUnlink?: (link: DevDocRowView['link']) => void;
}) {
  if (docs.length === 0) {
    return (
      <p className="text-body-sm text-text-tertiary">{NO_DEV_DOCS_LABEL}</p>
    );
  }
  return (
    <ul aria-label="연결된 개발 문서" className="flex flex-col gap-3">
      {docs.map((row) => (
        <li key={row.devDocId} className="flex items-start gap-3">
          <DevDocName
            row={row}
            onUnlink={onUnlink && (() => onUnlink(row.link))}
          />
        </li>
      ))}
    </ul>
  );
}

function SectionBody({
  doc,
  undoOrigin,
  itemKey,
  dev: { scope, itemOf },
}: DevSectionProps & { dev: DevLinksValue }) {
  const [picking, setPicking] = useState<Picking>(null);
  const writes = useLinkWrites(doc, undoOrigin, itemKey);
  const item = itemOf(itemKey);
  return (
    <section
      aria-label={TITLE}
      className="flex flex-col gap-3 border-t border-border-subtle p-4"
    >
      <h3 className="flex items-baseline gap-2 text-body font-semibold text-text">
        {TITLE}
        <span className="text-caption font-normal text-text-tertiary">
          {summaryOf(item)}
        </span>
      </h3>
      <OwnerField
        scope={scope}
        itemKey={itemKey}
        assignee={item.assignee}
        label="담당"
        labelClass="w-16"
      />
      <DevDocList
        docs={item.docs}
        onUnlink={scope.readOnly ? undefined : writes.unlink}
      />
      {!scope.readOnly && (
        <LinkPicker
          project={scope}
          picking={picking}
          onPicking={setPicking}
          addTitle="개발 문서 연결"
          choices={DEV_DOC_ONLY}
          hidden={new Set(item.docs.map(devDocKey))}
          onPick={writes.link}
        />
      )}
    </section>
  );
}

function ContextSection(props: DevSectionProps) {
  const dev = useDevLinks();
  return dev && <SectionBody {...props} dev={dev} />;
}

/** 프레임 패널 맨 위 `개발` 절(C05-1 · CD-4): 개발 담당 · 이은 개발 문서 · `＋ 개발 문서 연결`. 문서 화면 밖이면 없다 */
export function DevSection(props: DevSectionProps) {
  return (
    <DevLinksProvider doc={props.doc}>
      <ContextSection {...props} />
    </DevLinksProvider>
  );
}
