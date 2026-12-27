import {
  addQaIncidentLink,
  removeQaIncidentLink,
  selectQaIncidentLinks,
} from '@polaris/doc-model';
import {
  QA_TC_ROW_LINK_LIMIT,
  type QaIncidentLink,
  qaTcRowLinkKey,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type * as Y from 'yjs';
import { useDevDocTree } from '@/features/dev-docs';
import { QaPickChip } from '@/features/qa/components/QaPickChip';
import { QaTcLinkAddForm } from '@/features/qa/components/QaTcLinkAddForm';
import { useQaTargetSearch } from '@/features/qa/hooks/use-qa-target-search';
import { linkNames } from '@/features/qa/lib/qa-tc-link-names';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';
import { Button } from '@/ui';

/** 연결한 대상의 지금 이름, 찾지 못하면 연결할 때의 이름 */
function LinkChips({
  ws,
  projectKey,
  links,
  onRemove,
}: {
  ws: string;
  projectKey: string;
  links: readonly QaIncidentLink[];
  onRemove: (link: QaIncidentLink['link']) => void;
}) {
  const targets = useQaTargetSearch({
    ws,
    projectKey,
    q: '',
    kind: null,
    enabled: links.length > 0,
  });
  const tree = useDevDocTree(ws, projectKey);
  const names = linkNames(targets.data?.items ?? [], tree.data);
  if (links.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {links.map(({ link, label }) => {
        const key = qaTcRowLinkKey(link);
        const name = names.get(key) ?? label;
        return (
          <QaPickChip
            key={key}
            label={name}
            removeLabel={`${name} 빼기`}
            onRemove={() => onRemove(link)}
          />
        );
      })}
    </div>
  );
}

export interface QaIncidentLinksProps {
  ws: string;
  projectKey: string;
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

/** 관련 문서와 브랜치 연결, 후보 찾기는 TC 연결 추가와 같음 */
export function QaIncidentLinks({
  ws,
  projectKey,
  doc,
  undoOrigin,
}: QaIncidentLinksProps) {
  const links = useDocSelector(doc, selectQaIncidentLinks);
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2">
      <LinkChips
        ws={ws}
        projectKey={projectKey}
        links={links}
        onRemove={(link) => removeQaIncidentLink(doc, link, undoOrigin)}
      />
      {adding ? (
        <div className="w-full">
          <QaTcLinkAddForm
            ws={ws}
            projectKey={projectKey}
            hidden={new Set(links.map(({ link }) => qaTcRowLinkKey(link)))}
            onPick={(link, label) => {
              addQaIncidentLink(doc, { link, label }, undoOrigin);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      ) : (
        links.length < QA_TC_ROW_LINK_LIMIT && (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2"
            leadingIcon={<Plus aria-hidden />}
            onClick={() => setAdding(true)}
          >
            연결 추가
          </Button>
        )
      )}
    </div>
  );
}
