import { type IssueDetail, TrashKind } from '@polaris/schema';
import { useState } from 'react';
import { useTopBarCrumbs } from '@/features/app-shell';
import { IssueBodyField } from '@/features/issues/detail/components/IssueBodyField';
import { IssueHeader } from '@/features/issues/detail/components/IssueHeader';
import { IssueSidePanel } from '@/features/issues/detail/components/IssueSidePanel';
import { useIssueSave } from '@/features/issues/detail/hooks/use-issue-save';
import { useTextField } from '@/features/issues/detail/hooks/use-text-field';
import type { FieldPatch } from '@/features/issues/detail/lib/field-patch';
import {
  type SaveResult,
  SaveResultKind,
} from '@/features/issues/detail/lib/save-result';
import {
  COMMENT_COMPOSER_KIND,
  composerKinds,
  IssueTimeline,
} from '@/features/issues/detail/timeline';
import { useIssue } from '@/features/issues/hooks/use-issues';
import { PROGRESS_COMPOSER_KINDS } from '@/features/issues/progress';
import type { IssueTarget } from '@/features/issues/lib/links';
import { TrashUndoToast, useMoveToTrash } from '@/features/trash';
import { UnviewableDocument } from '@/features/unviewable-document';
import { isNotFound } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { Button } from '@/ui';

const CHANGED_FIRST =
  '다른 사람이 먼저 바꿔서 저장하지 않았습니다. 지금 값을 보여 줍니다.';

/** 속성 저장 결과 → 패널 알림(됐으면 null) */
function noticeOf(result: SaveResult): string | null {
  if (result.kind === SaveResultKind.Conflict) {
    return CHANGED_FIRST;
  }
  return result.kind === SaveResultKind.Failed ? result.message : null;
}

const LOAD_FAILED =
  '이슈를 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.';

/** 입력칸 종류: 진척(기본) · 막힘 · 인계 · 종료 · 댓글 */
const TIMELINE_KINDS = composerKinds(
  ...PROGRESS_COMPOSER_KINDS,
  COMMENT_COMPOSER_KIND,
);

export interface IssueDetailPageProps {
  ws: string;
  projectKey: string;
  number: number;
  /** 주소 `?entry=`: 그 타임라인 항목으로 스크롤 */
  entry?: string;
}

interface IssueViewProps {
  target: IssueTarget;
  issue: IssueDetail;
  entry?: string;
  onTrash: () => void;
}

/** 서버 오류 · 연결 끊김(404가 아닌 실패): 다시 시도 안내(#295와 같은 방식) */
function LoadFailed({ busy, onRetry }: { busy: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 px-10 py-8">
      <p className="text-body text-text">{LOAD_FAILED}</p>
      <Button variant="secondary" size="sm" disabled={busy} onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}

/** 이슈 본문 열(머리 · 설명 · 타임라인)과 오른쪽 패널 */
function IssueView({ target, issue, entry, onTrash }: IssueViewProps) {
  useTopBarCrumbs([issue.key]);
  const { save, saveField, busy } = useIssueSave(target);
  const [notice, setNotice] = useState<string | null>(null);
  const saveProperty = (change: FieldPatch) => {
    setNotice(null);
    void saveField(change, issue).then((result) => setNotice(noticeOf(result)));
  };
  const title = useTextField({ field: 'title', issue, save });
  const body = useTextField({ field: 'bodyMd', issue, save });
  return (
    <div className="flex h-full min-h-0 bg-surface">
      <article className="flex min-w-0 flex-1 flex-col gap-6 overflow-auto px-10 py-5">
        <IssueHeader
          target={target}
          issue={issue}
          title={title}
          busy={busy}
          onTrash={onTrash}
        />
        <IssueBodyField
          target={target}
          body={issue.bodyMd}
          field={body}
          busy={busy}
        />
        <IssueTimeline
          issue={target}
          kinds={TIMELINE_KINDS}
          focusEntry={entry}
        />
      </article>
      <IssueSidePanel
        target={target}
        issue={issue}
        onSave={saveProperty}
        notice={notice}
      />
    </div>
  );
}

/**
 * 이슈 상세(E04): 제목 · 본문을 그 자리에서 고치고(version 충돌이면 쓰던 글을 두고 고르게 한다), 오른쪽 패널에서
 * 속성 · 연결을 바꾼다. 없거나 휴지통 · 다른 팀이면(404) 볼 수 없음 안내, 서버 오류 · 연결 끊김은 다시 시도 안내
 */
export function IssueDetailPage({
  ws,
  projectKey,
  number,
  entry,
}: IssueDetailPageProps) {
  const target = { ws, projectKey, number };
  const {
    data: issue,
    error,
    refetch,
    isFetching,
  } = useIssue(ws, projectKey, number);
  const trash = useMoveToTrash(ws, projectKey);
  const invalidate = useInvalidate();
  const toast = (
    <TrashUndoToast
      moved={trash.moved}
      onUndo={() =>
        void trash.undo().finally(() => invalidate(wsKeys.issues(ws)))
      }
    />
  );
  if (error) {
    return isNotFound(error) ? (
      <>
        <UnviewableDocument />
        {toast}
      </>
    ) : (
      <LoadFailed busy={isFetching} onRetry={() => void refetch()} />
    );
  }
  if (!issue) {
    return null;
  }
  return (
    <>
      <IssueView
        target={target}
        issue={issue}
        entry={entry}
        onTrash={() =>
          void trash
            .move(TrashKind.enum.issue, issue.id)
            .then(() => invalidate(wsKeys.issues(ws)))
        }
      />
      {toast}
    </>
  );
}
