import {
  compareVersionLabels,
  type VersionItem as SchemaVersionItem,
} from '@polaris/schema';
import type { ChangeNoticeEvent } from '@/features/versions/lib/change-notice-contract';
import type { CompareSides } from '@/features/versions/lib/compare-view';

export const VersionView = {
  Compare: 'compare',
  Responses: 'responses',
} as const;

/** 버전 목록 창을 열며 함께 보일 것: 두 버전 비교(C15-2) · 한 버전의 알림 응답(C13-2) */
export type VersionViewRequest =
  | {
      view: typeof VersionView.Compare;
      fromLabel: string | null;
      versionId: string;
    }
  | {
      view: typeof VersionView.Responses;
      versionId: string;
      event: ChangeNoticeEvent;
    };

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** 받은함 기획 변경 · 일정 영향(C17)이 `?versions=true`와 함께 넘긴다 */
    versionView?: VersionViewRequest;
  }
}

/** 비교 요청의 양쪽. 앞 버전이 없거나 목록에 두 버전이 없으면 null */
export function requestedSides(
  versions: readonly SchemaVersionItem[],
  request: VersionViewRequest | undefined,
): CompareSides | null {
  if (request?.view !== VersionView.Compare || request.fromLabel === null) {
    return null;
  }
  const { fromLabel, versionId } = request;
  const from = versions.find(
    ({ label }) => compareVersionLabels(label, fromLabel) === 0,
  );
  const to = versions.find(({ id }) => id === versionId);
  return from && to ? { from: from.id, to: to.id } : null;
}
