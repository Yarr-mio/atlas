import { useState } from 'react';
import type * as Y from 'yjs';
import {
  LinkPicker,
  type Picking,
} from '@/editors/links/components/LinkPicker';
import { ContractName } from '@/editors/links/dev/components/ContractName';
import { DevDocName } from '@/editors/links/dev/components/DevDocName';
import { OwnerField } from '@/editors/links/dev/components/OwnerField';
import { NO_DEV_DOCS_LABEL } from '@/editors/links/dev/components/StatusChips';
import {
  type DevItemView,
  type DevLinksValue,
  useDevLinks,
} from '@/editors/links/dev/hooks/dev-links-context';
import {
  contractKey,
  type ContractRowView,
} from '@/editors/links/dev/lib/contract-rows';
import {
  devDocKey,
  type DevDocRowView,
} from '@/editors/links/dev/lib/dev-doc-rows';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { useLinkWrites } from '@/editors/links/hooks/use-link-writes';
import {
  CONTRACT_CHOICES,
  DEV_DOC_KIND,
} from '@/editors/links/lib/link-labels';
import type { UndoOrigin } from '@/shared/undo';

const TITLE = '개발';
const DEV_DOC_ONLY = [DEV_DOC_KIND] as const;

export interface DevSectionProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 화면(최상위 프레임) id */
  itemKey: string;
}

/** 머리 요약(C05-1) "담당 1 · 문서 2 · API · 테이블 2". 이은 API · 테이블이 없으면 뺀다 */
function summaryOf({ assignee, docs, contracts }: DevItemView): string {
  return [
    `담당 ${assignee ? 1 : 0}`,
    `문서 ${docs.length}`,
    ...(contracts.length === 0 ? [] : [`API · 테이블 ${contracts.length}`]),
  ].join(' · ');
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

function ContractList({
  scope,
  rows,
  onUnlink,
}: {
  scope: LinkScope;
  rows: readonly ContractRowView[];
  onUnlink?: (link: ContractRowView['link']) => void;
}) {
  return rows.length === 0 ? null : (
    <ul aria-label="연결된 API · 테이블" className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={contractKey(row)} className="flex items-start gap-3">
          <ContractName
            scope={scope}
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
  const [pickingDoc, setPickingDoc] = useState<Picking>(null);
  const [pickingContract, setPickingContract] = useState<Picking>(null);
  const writes = useLinkWrites(doc, undoOrigin, itemKey);
  const item = itemOf(itemKey);
  const onUnlink = scope.readOnly ? undefined : writes.unlink;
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
      <OwnerField scope={scope} item={item} label="담당" labelClass="w-16" />
      <DevDocList docs={item.docs} onUnlink={onUnlink} />
      <ContractList scope={scope} rows={item.contracts} onUnlink={onUnlink} />
      {!scope.readOnly && (
        <>
          <LinkPicker
            project={scope}
            picking={pickingDoc}
            onPicking={setPickingDoc}
            addTitle="개발 문서 연결"
            choices={DEV_DOC_ONLY}
            hidden={new Set(item.docs.map(devDocKey))}
            onPick={writes.link}
          />
          <LinkPicker
            project={scope}
            picking={pickingContract}
            onPicking={setPickingContract}
            addTitle="API · 테이블 연결"
            choices={CONTRACT_CHOICES}
            hidden={new Set(item.contracts.map(contractKey))}
            onPick={writes.link}
          />
        </>
      )}
    </section>
  );
}

/** 프레임 패널 맨 위 `개발` 절(C05-1 · CD-4): 개발 담당 · 이은 개발 문서 · API · 테이블(CD-8), `＋ 개발 문서 연결` · `＋ API · 테이블 연결`. DevLinksProvider 밖이면 없다 */
export function DevSection(props: DevSectionProps) {
  const dev = useDevLinks();
  return dev && <SectionBody {...props} dev={dev} />;
}
