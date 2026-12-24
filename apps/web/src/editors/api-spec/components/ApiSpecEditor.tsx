import {
  type ApiSpecView,
  fixedDocDuplicates,
  selectApiSpec,
} from '@polaris/doc-model';
import { ApiItemType } from '@polaris/schema';
import type { ReactNode } from 'react';
import type * as Y from 'yjs';
import { ApiTabBar } from '@/editors/api-spec/components/ApiTabBar';
import { EndpointsTab } from '@/editors/api-spec/components/EndpointsTab';
import { ErrorCodesTab } from '@/editors/api-spec/components/ErrorCodesTab';
import { SchemasTab } from '@/editors/api-spec/components/SchemasTab';
import {
  ApiSpecContext,
  type ErdLinkProps,
} from '@/editors/api-spec/hooks/api-spec-context';
import { useCompositionHold } from '@/editors/api-spec/hooks/use-composition-hold';
import { useItemSelection } from '@/editors/api-spec/hooks/use-item-selection';
import { OpenApiActions } from '@/editors/api-spec/openapi/components/OpenApiActions';
import { type RemoteHold, useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface ApiSpecEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  remoteHold: RemoteHold;
  /** 문서 이름. 내보내는 파일 이름과 OpenAPI 제목에 쓴다 */
  title: string;
  /** `[[API 명세#POST /saves]]`로 열었을 때 고를 항목 */
  focusItemId: string | null;
  repoAliases: readonly string[];
  renderErdLink?: (props: ErdLinkProps) => ReactNode;
}

interface Loaded {
  readonly spec: ApiSpecView;
  readonly duplicates: ReadonlySet<string>;
}

const selectLoaded = (doc: Y.Doc): Loaded => ({
  spec: selectApiSpec(doc),
  duplicates: fixedDocDuplicates(doc, 'api_spec'),
});

const TAB_PANEL = {
  [ApiItemType.enum.endpoint]: EndpointsTab,
  [ApiItemType.enum.schema]: SchemasTab,
  [ApiItemType.enum.error_code]: ErrorCodesTab,
} as const;

/** API 명세 편집기(CM-2 · D12): 엔드포인트 · 공용 스키마 · 에러 코드 탭과 OpenAPI 가져오기 · 내보내기 */
export function ApiSpecEditor({
  doc,
  undoOrigin,
  remoteHold,
  title,
  focusItemId,
  repoAliases,
  renderErdLink,
}: ApiSpecEditorProps) {
  const { spec, duplicates } = useDocSelector(doc, selectLoaded);
  const { tab, picked, setTab, pick, open } = useItemSelection(
    spec,
    focusItemId,
  );
  const composition = useCompositionHold(remoteHold);
  const Panel = TAB_PANEL[tab];
  return (
    <ApiSpecContext
      value={{
        doc,
        undoOrigin,
        spec,
        duplicates,
        repoAliases,
        open,
        renderErdLink,
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col" {...composition}>
        <ApiTabBar value={tab} onChange={setTab}>
          <OpenApiActions title={title} />
        </ApiTabBar>
        <div className="flex min-h-0 flex-1 flex-col bg-surface-subtle p-6">
          <div
            role="tabpanel"
            className="flex min-h-140 flex-1 flex-col overflow-hidden rounded-card border border-border-subtle bg-surface"
          >
            <Panel selectedId={picked[tab]} onCreated={(id) => pick(tab, id)} />
          </div>
        </div>
      </div>
    </ApiSpecContext>
  );
}
