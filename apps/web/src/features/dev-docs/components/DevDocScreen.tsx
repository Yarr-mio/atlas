import {
  type DevDocHead,
  isFixedDevDocKind,
  showsRepositorySplit,
} from '@polaris/schema';
import { FixedDocBody, FixedDocLinkScope } from '@/features/dev-docs/common';
import { DevDocBody } from '@/features/dev-docs/components/DevDocBody';
import { DevDocHeader } from '@/features/dev-docs/components/DevDocHeader';
import {
  useDevDocHead,
  useRepositories,
} from '@/features/dev-docs/hooks/use-dev-docs';
import { DevDocVariantToggle } from '@/features/dev-docs/components/DevDocVariantToggle';
import { useBodyVariant } from '@/features/dev-docs/hooks/use-body-variant';
import { devDocCrumbs } from '@/features/dev-docs/lib/path';
import { useTopBarCrumbs } from '@/features/app-shell';
import { UnviewableDocument } from '@/features/unviewable-document';
import { isNotFound } from '@/shared/api-client';
import type { DevDocSearch } from '@/features/dev-docs/lib/doc-search';
import {
  CommentsSlotProvider,
  DevDocPanelArea,
  DevDocPanelProvider,
  DevDocSidePanel,
  useCommentsSlotState,
  useDevDocPanelState,
} from '@/features/dev-docs/panel';

export interface DevDocScreenProps {
  ws: string;
  projectKey: string;
  devDocId: string;
  /** 위키링크 `[[문서#제목]]`으로 열었을 때의 버전 · 제목 */
  search?: DevDocSearch;
}

const LOAD_FAILED = '문서를 불러오지 못했습니다.';

/**
 * 개발 문서 화면: 머리 + 본문(고정 문서는 종류별 편집기) + 오른쪽 패널. DevDocPage가 지연 로딩한다.
 * 패널 열림 · 탭과 `댓글` 탭 자리는 여기서 가져 본문 댓글(W11-07)이 쓴다
 */
export function DevDocScreen({
  ws,
  projectKey,
  devDocId,
  search,
}: DevDocScreenProps) {
  const { data: head, error } = useDevDocHead(ws, projectKey, devDocId);
  const { data: repositories } = useRepositories(ws, projectKey);
  const panel = useDevDocPanelState();
  const commentsSlot = useCommentsSlotState();
  if (error) {
    // 휴지통으로 옮겼거나 지운 문서(남이 옮긴 문서를 보던 중 포함)는 볼 수 없는 문서 안내(I05)
    return isNotFound(error) ? (
      <UnviewableDocument />
    ) : (
      <p role="alert" className="p-8 text-body-sm text-text-danger">
        {LOAD_FAILED}
      </p>
    );
  }
  if (!head) {
    return null;
  }
  return (
    <DevDocPanelProvider value={panel}>
      <CommentsSlotProvider value={commentsSlot}>
        <DevDocArticle
          ws={ws}
          projectKey={projectKey}
          devDocId={devDocId}
          search={search}
          head={head}
          split={showsRepositorySplit(repositories?.items.length ?? 0)}
        />
      </CommentsSlotProvider>
    </DevDocPanelProvider>
  );
}

interface DevDocArticleProps extends DevDocScreenProps {
  head: DevDocHead;
  split: boolean;
}

/** 머리 + 본문 + 오른쪽 패널. 상단 바 경로에 레포 · 브랜치 폴더 · 카테고리를 더한다(D2) */
function DevDocArticle({
  ws,
  projectKey,
  devDocId,
  search,
  head,
  split,
}: DevDocArticleProps) {
  useTopBarCrumbs(devDocCrumbs(head, split));
  const body = useBodyVariant(head, search ?? {});
  const fixedKind = isFixedDevDocKind(head.kind) ? head.kind : null;
  const structuredId = head.documents.structured;
  const target = { ws, projectKey, devDocId };
  const sidePanel = <DevDocSidePanel {...target} head={head} />;
  return (
    <article className="flex min-h-full flex-col bg-surface">
      <DevDocHeader
        head={head}
        target={target}
        tabs={
          fixedKind !== null || body.single ? null : (
            <DevDocVariantToggle value={body.variant} onChange={body.pick} />
          )
        }
      />
      {fixedKind !== null && structuredId !== null ? (
        <FixedDocLinkScope kind={fixedKind} documentId={structuredId}>
          <DevDocPanelArea panel={sidePanel}>
            <FixedDocBody
              key={structuredId}
              ws={ws}
              projectKey={projectKey}
              head={head}
              kind={fixedKind}
              documentId={structuredId}
              heading={search?.heading}
            />
          </DevDocPanelArea>
        </FixedDocLinkScope>
      ) : (
        <DevDocPanelArea panel={sidePanel}>
          <DevDocBody {...target} head={head} search={search} body={body} />
        </DevDocPanelArea>
      )}
    </article>
  );
}
