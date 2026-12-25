import {
  qaIncidentSectionBody,
  prdBodyJson,
  seedQaIncident,
  selectQaIncidentSections,
} from '@polaris/doc-model';
import {
  QA_INCIDENT_FIELD_NODE,
  type QaIncidentNode,
  type QaIncidentType,
} from '@polaris/schema';
import { useRef } from 'react';
import { expect } from 'vitest';
import { type Locator, page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  IncidentEditorProvider,
  type IncidentMember,
  IncidentSectionEditor,
} from '@/editors/incident';
import { useDocUndo } from '@/shared/undo';

const ASSETS = { ws: 'acme', projectKey: 'ATLAS' };

export const MEMBERS: readonly IncidentMember[] = [
  {
    userId: '0193f6b0-0000-7000-8000-000000000001',
    name: '하늘',
    email: 'haneul@example.com',
  },
  {
    userId: '0193f6b0-0000-7000-8000-000000000002',
    name: '민석',
    email: 'minseok@example.com',
  },
];

export interface IncidentPageProps {
  doc: Y.Doc;
  type: QaIncidentType;
}

/** 문서 화면처럼 공통 실행 취소 안에 절 편집기를 둠, 편집기 이름은 `절 key 본문` */
export function IncidentPage({ doc, type }: IncidentPageProps) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} className="w-164">
      <IncidentEditorProvider
        doc={doc}
        undoOrigin={undoOrigin}
        assets={ASSETS}
        members={MEMBERS}
      >
        {selectQaIncidentSections(doc, type).map(({ id, key }) => (
          <IncidentSectionEditor
            key={id}
            doc={doc}
            sectionId={id}
            heading={key}
          />
        ))}
      </IncidentEditorProvider>
    </div>
  );
}

export function seededIncident(type: QaIncidentType = 'report'): Y.Doc {
  const doc = new Y.Doc();
  seedQaIncident(doc, { type, info: {} });
  return doc;
}

export async function openIncident(
  doc = seededIncident(),
  type: QaIncidentType = 'report',
) {
  const screen = await render(<IncidentPage doc={doc} type={type} />);
  const editor = (key: string) =>
    screen.getByRole('textbox', { name: `${key} 본문` });
  /** 절 본문 블록 JSON */
  const body = (key: string): QaIncidentNode[] => {
    const section = selectQaIncidentSections(doc, type).find(
      (item) => item.key === key,
    );
    const fragment = section && qaIncidentSectionBody(doc, section.id);
    return fragment ? prdBodyJson(fragment) : [];
  };
  return { doc, screen, editor, body };
}

/** 누른 글의 끝에 커서를 둠, Mac의 End 키는 커서를 옮기지 않음 */
export async function clickEnd(target: Locator): Promise<void> {
  await target.click();
  const selection = getSelection();
  selection?.selectAllChildren(target.element());
  selection?.collapseToEnd();
}

/** 소제목 바로 아래 문단 끝에 커서를 둠 */
export async function clickUnder(
  editor: Locator,
  title: string,
): Promise<void> {
  const heading = editor.getByText(title, { exact: true });
  await expect.element(heading).toBeInTheDocument();
  const paragraph = heading.element().nextElementSibling;
  if (!paragraph) {
    throw new Error(`${title} 아래 문단이 없다`);
  }
  await clickEnd(page.elementLocator(paragraph));
}

/** 트리의 모든 노드를 문서 순서로 */
export function flat(nodes: readonly QaIncidentNode[]): QaIncidentNode[] {
  return nodes.flatMap((node) => [
    node,
    ...('content' in node ? flat(node.content) : []),
  ]);
}

/** 본문에 든 칸의 값 */
export function fieldsIn(nodes: readonly QaIncidentNode[]) {
  return flat(nodes).flatMap((node) =>
    node.type === QA_INCIDENT_FIELD_NODE ? [node.attrs] : [],
  );
}

/** 본문의 글자만 이어 붙임 */
export function textIn(nodes: readonly QaIncidentNode[]): string {
  return flat(nodes)
    .map((node) => ('text' in node ? node.text : ''))
    .join('');
}
