import {
  addEnvironment,
  addEnvVar,
  ensureSchemaVersion,
  type FixedDocEdit,
  setEnvironmentOwner,
} from '@polaris/doc-model';
import { useRef, useState } from 'react';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { EnvironmentEditor } from '@/editors/environment';
import { RemoteHold } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';

const MINSEOK = { userId: crypto.randomUUID(), name: '민석' };
const JUNHO = { userId: crypto.randomUUID(), name: '준호' };
const MEMBERS = [MINSEOK, JUNHO];
const REPO_ALIASES = ['FE', 'BE'];
/** 1280px 화면에서 문서 패널을 뺀 카드 안쪽 폭(D15) */
const CARD_WIDTH = 606;

export function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(`거부된 명령: ${edit.reason}`);
  }
  return edit.id;
}

/** 피그마 D15의 환경 셋 · 변수 넷 */
export function seedEnvironment() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const environment = (
    name: string,
    url: string,
    deployMethod: string,
    owners: readonly { userId: string }[],
  ) => {
    const id = idOf(addEnvironment(doc, { name, url, deployMethod }));
    for (const { userId } of owners) {
      setEnvironmentOwner(doc, id, { userId, on: true });
    }
    return id;
  };
  environment('local', 'http://localhost:5173', 'docker compose', MEMBERS);
  environment('staging', 'https://staging.atlas.app', 'main 머지 시 자동', [
    JUNHO,
  ]);
  const prod = environment(
    'prod',
    'https://atlas.app',
    '태그 푸시 시 수동 승인',
    [JUNHO],
  );
  addEnvVar(doc, {
    name: 'DATABASE_URL',
    description: 'Postgres 연결 문자열',
    repoAlias: 'BE',
    secret: true,
  });
  addEnvVar(doc, {
    name: 'S3_BUCKET',
    description: '첨부 버킷 이름',
    repoAlias: 'BE',
    example: 'atlas-files',
  });
  addEnvVar(doc, {
    name: 'VITE_API_URL',
    description: 'API 주소',
    repoAlias: 'FE',
    example: 'http://localhost:3000',
  });
  addEnvVar(doc, {
    name: 'GITHUB_APP_KEY',
    description: 'App 비공개 키',
    repoAlias: 'BE',
    required: false,
    secret: true,
  });
  return { doc, prod };
}

function EnvironmentPage({
  doc,
  focusItemId,
}: {
  doc: Y.Doc;
  focusItemId: string | null;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const [remoteHold] = useState(() => new RemoteHold());
  return (
    <div
      ref={scope}
      data-testid="editor"
      style={{ width: CARD_WIDTH }}
      className="flex flex-col gap-4 bg-surface"
    >
      <EnvironmentEditor
        doc={doc}
        undoOrigin={undoOrigin}
        remoteHold={remoteHold}
        repoAliases={REPO_ALIASES}
        members={MEMBERS}
        focusItemId={focusItemId}
      />
    </div>
  );
}

export const renderEnvironment = (
  doc: Y.Doc,
  focusItemId: string | null = null,
) => render(<EnvironmentPage doc={doc} focusItemId={focusItemId} />);
