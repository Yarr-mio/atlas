import {
  addArchitectureArrow,
  addArchitectureNode,
  ensureSchemaVersion,
  type FixedDocEdit,
  markdownTextOf,
} from '@polaris/doc-model';
import { useRef, useState } from 'react';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { ArchitectureEditor } from '@/editors/architecture';
import type { CanvasPoint } from '@/editors/canvas';
import { FixedPanelSlot } from '@/editors/canvas/testing/panel-layout';
import { RemoteHold } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';

/** 1280px 화면에서 문서 패널을 뺀 카드 폭(D14) */
const CARD_WIDTH = 656;
const PANEL_WIDTH = 320;
const DESCRIPTION =
  'FE(org/atlas-web)는 api-server만 부른다. 실시간 편집은 같은 프로세스의 Hocuspocus(WebSocket). 파일은 S3, GitHub는 App 웹훅으로만 들어온다.';

export function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(`거부된 명령: ${edit.reason}`);
  }
  return edit.id;
}

export function newArchitectureDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

/** 피그마 D14의 노드 다섯 · 화살표 넷 */
export function seedArchitecture() {
  const doc = newArchitectureDoc();
  type Input = Parameters<typeof addArchitectureNode>[1];
  const node = (input: Input, at: CanvasPoint) =>
    idOf(addArchitectureNode(doc, input, at));
  const web = node(
    { name: 'web (React SPA)', repoAlias: 'FE' },
    { x: 0, y: 0 },
  );
  const api = node(
    { name: 'api-server (NestJS)', repoAlias: 'BE' },
    { x: 290, y: 0 },
  );
  const github = node({ name: 'GitHub', kind: 'external' }, { x: 610, y: 0 });
  const db = node({ name: 'PostgreSQL', kind: 'database' }, { x: 180, y: 160 });
  const s3 = node({ name: 'S3', kind: 'external' }, { x: 440, y: 160 });
  const arrow = (from: string, to: string, label: string) =>
    idOf(addArchitectureArrow(doc, { from, to, label }));
  const http = arrow(web, api, 'HTTP · WS');
  arrow(github, api, 'App 웹훅');
  arrow(api, db, 'Prisma');
  arrow(api, s3, '파일');
  markdownTextOf(doc).insert(0, DESCRIPTION);
  return { doc, web, api, github, db, s3, http };
}

export interface ArchitecturePageProps {
  doc: Y.Doc;
  focusItemId?: string | null;
  onRepoToggle?: (alias: string) => void;
}

/** 문서 화면처럼 ⌘Z 범위는 본문만이고 오른쪽 패널 자리는 그 밖에 있다 */
export function ArchitecturePage({
  doc,
  focusItemId = null,
  onRepoToggle = () => undefined,
}: ArchitecturePageProps) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const [remoteHold] = useState(() => new RemoteHold());
  return (
    <div
      data-testid="editor"
      style={{ width: CARD_WIDTH + PANEL_WIDTH, height: 600, display: 'flex' }}
      className="bg-surface"
    >
      <FixedPanelSlot width={PANEL_WIDTH}>
        <div ref={scope}>
          <ArchitectureEditor
            doc={doc}
            undoOrigin={undoOrigin}
            remoteHold={remoteHold}
            repos={[
              { alias: 'FE', filtered: false },
              { alias: 'BE', filtered: true },
            ]}
            onRepoToggle={onRepoToggle}
            focusItemId={focusItemId}
          />
        </div>
      </FixedPanelSlot>
    </div>
  );
}

export const renderArchitecture = (
  doc: Y.Doc,
  props: Omit<ArchitecturePageProps, 'doc'> = {},
) => render(<ArchitecturePage doc={doc} {...props} />);
