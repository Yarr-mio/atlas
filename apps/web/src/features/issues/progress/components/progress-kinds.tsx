import { PostableStatusKind, STATUS_UPDATE_KIND_LABEL } from '@polaris/schema';
import type { ReactNode } from 'react';
import { HandoffKindInput } from '@/features/issues/progress/components/HandoffKindInput';
import { StatusKindInput } from '@/features/issues/progress/components/StatusKindInput';
import type { IssueTarget } from '@/features/issues/lib/links';

interface KindInputProps {
  issue: IssueTarget;
  kindPicker: ReactNode;
}

function statusKind(kind: PostableStatusKind) {
  return {
    id: kind,
    label: STATUS_UPDATE_KIND_LABEL[kind],
    Input: (props: KindInputProps) => (
      <StatusKindInput {...props} kind={kind} />
    ),
  };
}

/**
 * 이슈 타임라인 입력칸의 진행 기록 종류(E04 진척 · 막힘 · 인계 · 종료, 진척이 기본값). 모양은 타임라인의
 * ComposerKind와 같다. 시작은 에이전트(MCP)만 남긴다
 */
export const PROGRESS_COMPOSER_KINDS = [
  statusKind(PostableStatusKind.enum.progress),
  statusKind(PostableStatusKind.enum.blocked),
  {
    id: PostableStatusKind.enum.handoff,
    label: STATUS_UPDATE_KIND_LABEL.handoff,
    Input: HandoffKindInput,
  },
  statusKind(PostableStatusKind.enum.done),
] as const;
