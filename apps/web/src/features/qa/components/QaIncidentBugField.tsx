import {
  addQaIncidentBug,
  removeQaIncidentBug,
  selectQaIncidentBugs,
} from '@polaris/doc-model';
import {
  QA_INCIDENT_BUG_LIMIT,
  type QaIncidentBug,
  qaIncidentBugText,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import type * as Y from 'yjs';
import { QaIncidentBugLinks } from '@/features/qa/components/QaIncidentBugLinks';
import { useIncidentBugList } from '@/features/qa/hooks/use-qa-incident-bugs';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';
import { Button, Input, Popover } from '@/ui';

const EMPTY = '찾는 버그 리포트가 없습니다';
const LOADING = '불러오는 중';
const LOAD_FAILED = '버그 리포트를 불러오지 못했습니다.';

interface PickerProps {
  ws: string;
  projectKey: string;
  linked: readonly QaIncidentBug[];
  onPick: (bug: QaIncidentBug) => void;
}

/** 번호나 제목으로 찾는 버그 리포트 후보 */
function BugPicker({ ws, projectKey, linked, onPick }: PickerProps) {
  const [query, setQuery] = useState('');
  const { candidates, pending, failed } = useIncidentBugList(
    ws,
    projectKey,
    true,
  );
  const needle = query.trim().toLowerCase();
  const found = candidates.filter(
    (item) =>
      !linked.some(({ bugId }) => bugId === item.id) &&
      qaIncidentBugText(item).toLowerCase().includes(needle),
  );
  const emptyText = pending ? LOADING : EMPTY;
  return (
    <div className="flex w-80 flex-col gap-2 p-2">
      <Input
        aria-label="버그 리포트 검색"
        placeholder="번호나 제목 검색"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <div className="flex max-h-64 flex-col overflow-auto">
        {found.map(({ id, seq, title }) => (
          <Button
            key={id}
            variant="ghost"
            size="sm"
            className="shrink-0 justify-start"
            onClick={() => onPick({ bugId: id, seq, title })}
          >
            <span className="truncate">
              {qaIncidentBugText({ seq, title })}
            </span>
          </Button>
        ))}
        {found.length === 0 && (
          <p className="px-2 py-1 text-caption text-text-tertiary">
            {failed ? LOAD_FAILED : emptyText}
          </p>
        )}
      </div>
    </div>
  );
}

export interface QaIncidentBugFieldProps {
  ws: string;
  projectKey: string;
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

/** 문서 정보의 관련 버그 리포트 칸, 연결 추가와 빼기 */
export function QaIncidentBugField({
  ws,
  projectKey,
  doc,
  undoOrigin,
}: QaIncidentBugFieldProps) {
  const bugs = useDocSelector(doc, selectQaIncidentBugs);
  return (
    <div className="flex flex-col items-start gap-2">
      <QaIncidentBugLinks
        ws={ws}
        projectKey={projectKey}
        bugs={bugs}
        onRemove={(bugId) => removeQaIncidentBug(doc, bugId, undoOrigin)}
      />
      {bugs.length < QA_INCIDENT_BUG_LIMIT && (
        <Popover
          label="버그 리포트 연결"
          trigger={(props) => (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2"
              leadingIcon={<Plus aria-hidden />}
              {...props}
            >
              버그 리포트 연결
            </Button>
          )}
        >
          {(close) => (
            <BugPicker
              ws={ws}
              projectKey={projectKey}
              linked={bugs}
              onPick={(bug) => {
                addQaIncidentBug(doc, bug, undoOrigin);
                close();
              }}
            />
          )}
        </Popover>
      )}
    </div>
  );
}
