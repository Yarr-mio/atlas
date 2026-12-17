import { StrictMode, useEffect, useRef } from 'react';
import { expect, inject } from 'vitest';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { DesignCanvasEditor } from '@/editors/design-canvas/components/DesignCanvasEditor';
import type { CanvasFocus } from '@/editors/design-canvas/lib/canvas-focus';
import {
  type PolicySource,
  PolicySourceContext,
} from '@/editors/design-canvas/panel/linked-spec';
import type { AssetTarget } from '@/shared/asset-upload';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';
import { PanelSlot } from '@/editors/canvas/testing/panel-layout';

export const PAGE_BOX = { width: 1000, height: 640 };

/** 문서 화면 자리 크기(px): 레이어 열 + 캔버스 + 오른쪽 패널 */
export interface PageBox {
  readonly width: number;
  readonly height: number;
}

export interface RenderCollabDesignCanvasOptions {
  /** 이미지를 올릴 프로젝트(CV-4 테스트) */
  assets?: AssetTarget;
  /** 문서 화면 자리 크기. 없으면 PAGE_BOX */
  box?: PageBox;
  /** 함께 연 정책 정의표(공통 정책 테스트, SP-6 · SP-9) */
  policy?: PolicySource;
}

export interface CollabDesignCanvasPageProps {
  label: string;
  documentId: string;
  onSynced: (doc: Y.Doc) => void;
  /** 이미지를 올릴 프로젝트(CV-4 테스트) */
  assets?: AssetTarget;
  box?: PageBox;
  /** 캔버스 열기 요청(SP-11 연결 명세 테스트) */
  focus?: CanvasFocus;
  policy?: PolicySource;
}

/**
 * 실제 문서 화면(DocumentSession · DocumentLayout)과 같은 조건: Hocuspocus provider로 연 문서 + awareness
 * + 공통 ⌘Z + 오른쪽 패널 자리 안에 디자인 캔버스를 둔다
 */
export function CollabDesignCanvasPage({
  label,
  documentId,
  onSynced,
  assets,
  box = PAGE_BOX,
  focus,
  policy,
}: CollabDesignCanvasPageProps) {
  const { doc, connection, awareness } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const { synced } = connection;
  useEffect(() => {
    if (synced) {
      onSynced(doc);
    }
  }, [synced, doc, onSynced]);
  return (
    <div ref={scope} data-testid={label} style={box} className="flex">
      <PanelSlot>
        <CollabAwarenessProvider value={awareness}>
          <PolicySourceContext value={policy ?? null}>
            <DesignCanvasEditor
              doc={doc}
              undoOrigin={undoOrigin}
              {...(focus ? { focus } : {})}
              {...(assets ? { assets } : {})}
            />
          </PolicySourceContext>
        </CollabAwarenessProvider>
      </PanelSlot>
    </div>
  );
}

/**
 * 앱(main.tsx)처럼 StrictMode 안에서 협업 연결로 디자인 캔버스를 띄운다. labels마다 같은 문서를 여는 화면 하나씩.
 * 동기화된 첫 문서에 seed로 내용을 넣는다
 */
export async function renderCollabDesignCanvas<T>(
  seed: (doc: Y.Doc) => T,
  labels: readonly string[] = ['a'],
  { assets, box, policy }: RenderCollabDesignCanvasOptions = {},
) {
  const documentId = crypto.randomUUID();
  const opened = new Map<string, Y.Doc>();
  const screen = await render(
    <StrictMode>
      {labels.map((label) => (
        <CollabDesignCanvasPage
          key={label}
          label={label}
          documentId={documentId}
          onSynced={(doc) => opened.set(label, doc)}
          {...(assets ? { assets } : {})}
          {...(box ? { box } : {})}
          {...(policy ? { policy } : {})}
        />
      ))}
    </StrictMode>,
  );
  await expect.poll(() => opened.size).toBe(labels.length);
  const docs = labels.map((label) => opened.get(label)!);
  return { screen, docs, seeded: seed(docs[0]!) };
}
