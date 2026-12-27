import { checkQaIncident, selectQaIncidentSections } from '@polaris/doc-model';
import { qaIncidentCollabName, type QaIncidentDetail } from '@polaris/schema';
import { useCallback, useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import {
  IncidentEditorProvider,
  IncidentSectionEditor,
} from '@/editors/incident';
import {
  ConnectionNotices,
  PresenceAvatars,
} from '@/features/document-presence';
import { QaIncidentDocument } from '@/features/qa/components/QaIncidentDocument';
import { QaIncidentFrame } from '@/features/qa/components/QaIncidentFrame';
import { QaIncidentInfoForm } from '@/features/qa/components/QaIncidentInfoForm';
import { QaIncidentReadView } from '@/features/qa/components/QaIncidentReadView';
import { QaTcMentionContext } from '@/features/qa/hooks/qa-tc-mention-context';
import { incidentHeadings } from '@/features/qa/lib/incident-view';
import { useMembers } from '@/features/workspace-settings';
import {
  CollabAwarenessProvider,
  useCollabDocument,
  useDocSelector,
} from '@/shared/collab';
import { type UndoOrigin, useDocUndo } from '@/shared/undo';

interface EditableDocumentProps {
  ws: string;
  projectKey: string;
  item: QaIncidentDetail;
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

function EditableDocument({
  ws,
  projectKey,
  item,
  doc,
  undoOrigin,
}: EditableDocumentProps) {
  const { type } = item;
  const sections = useDocSelector(
    doc,
    useCallback((from: Y.Doc) => selectQaIncidentSections(from, type), [type]),
  );
  const assets = useMemo(() => ({ ws, projectKey }), [ws, projectKey]);
  const loaded = useMembers(ws).data?.items;
  const mention = useMemo(
    () => ({ ws, members: loaded ?? [], requestMembers: () => undefined }),
    [ws, loaded],
  );
  return (
    <QaTcMentionContext value={mention}>
      <IncidentEditorProvider
        doc={doc}
        undoOrigin={undoOrigin}
        assets={assets}
        members={mention.members}
      >
        <QaIncidentDocument
          item={item}
          info={
            <QaIncidentInfoForm
              ws={ws}
              projectKey={projectKey}
              doc={doc}
              type={type}
              undoOrigin={undoOrigin}
            />
          }
          sections={incidentHeadings(type, sections)}
          renderBody={({ id, heading }) => (
            <IncidentSectionEditor doc={doc} sectionId={id} heading={heading} />
          )}
        />
      </IncidentEditorProvider>
    </QaTcMentionContext>
  );
}

export interface QaIncidentEditorProps {
  ws: string;
  projectKey: string;
  item: QaIncidentDetail;
  /** 테스트에서 협업 서버 주소 지정 */
  collabUrl?: string;
}

/** 함께 편집하는 장애 리포트, 내용을 받기 전에는 저장된 내용을 읽기 전용으로 보임 */
export function QaIncidentEditor({
  ws,
  projectKey,
  item,
  collabUrl,
}: QaIncidentEditorProps) {
  const { doc, connection, presence, awareness } = useCollabDocument(
    qaIncidentCollabName(item.id),
    collabUrl,
  );
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const { type } = item;
  /** 저장을 기다리는 편집까지 담은 지금 내용 */
  const latest = useCallback((): QaIncidentDetail => {
    const check = checkQaIncident(doc, type);
    return check.ok ? { ...item, content: check.content } : item;
  }, [doc, type, item]);
  return (
    <div ref={scope} className="h-full min-h-0">
      <QaIncidentFrame
        ws={ws}
        projectKey={projectKey}
        item={item}
        latest={latest}
        presence={<PresenceAvatars others={presence.others} />}
      >
        {connection.loaded ? (
          <CollabAwarenessProvider value={awareness}>
            <EditableDocument
              ws={ws}
              projectKey={projectKey}
              item={item}
              doc={doc}
              undoOrigin={undoOrigin}
            />
          </CollabAwarenessProvider>
        ) : (
          <QaIncidentReadView ws={ws} projectKey={projectKey} item={item} />
        )}
      </QaIncidentFrame>
      <ConnectionNotices connection={connection} />
    </div>
  );
}
