import {
  prdBodyJson,
  prdSectionBody,
  seedPrd,
  selectPrdSections,
} from '@polaris/doc-model';
import type { PrdNode } from '@polaris/schema';
import { useRef, useState } from 'react';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { PrdEditor } from '@/editors/prd/components/PrdEditor';
import { RightPanelSlotProvider } from '@/shared/right-panel';
import { useDocUndo } from '@/shared/undo';

export const ASSETS = { ws: 'acme', projectKey: 'ATLAS' };

export interface PrdPageProps {
  doc: Y.Doc;
}

/** 문서 화면처럼 공통 ⌘Z(useDocUndo) · 오른쪽 패널 자리 안에 PRD 편집기를 둔다 */
export function PrdPage({ doc }: PrdPageProps) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const [panelSlot, setPanelSlot] = useState<HTMLElement | null>(null);
  return (
    <div ref={scope}>
      <RightPanelSlotProvider value={panelSlot}>
        <PrdEditor doc={doc} undoOrigin={undoOrigin} assets={ASSETS} />
      </RightPanelSlotProvider>
      <div ref={setPanelSlot} />
    </div>
  );
}

export function seededDoc(): Y.Doc {
  const doc = new Y.Doc();
  seedPrd(doc, { product: '알림톡', author: '민석', writtenOn: '2026-12-14' });
  return doc;
}

export function bodyOf(doc: Y.Doc, index: number): PrdNode[] {
  const section = selectPrdSections(doc)[index];
  const body = section && prdSectionBody(doc, section.id);
  return body ? prdBodyJson(body) : [];
}

export function textOf(nodes: readonly PrdNode[]): string {
  return nodes
    .map((node) =>
      'text' in node
        ? node.text
        : 'content' in node
          ? textOf(node.content)
          : '',
    )
    .join('');
}

export async function openPrd(doc = seededDoc()) {
  const screen = await render(<PrdPage doc={doc} />);
  const editor = (number: number) =>
    screen.getByRole('textbox', {
      name: new RegExp(`^${number}\\. .+ 본문$`),
    });
  return { doc, screen, editor };
}
