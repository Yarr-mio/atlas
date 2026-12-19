import {
  AnchorKind,
  VERSION_NOW,
  type VersionChange,
  VersionChangeKind,
  type VersionItem,
  type VersionSide,
  versionName,
} from '@polaris/schema';

/** 바뀐 곳 거르기: 전체 또는 변화 종류 하나 */
export const ALL_CHANGES = 'all';
export type CompareFilter = typeof ALL_CHANGES | VersionChangeKind;

export const CHANGE_KIND_LABEL: Readonly<Record<VersionChangeKind, string>> = {
  added: '추가',
  updated: '변경',
  moved: '이동',
  deleted: '삭제',
};

const NOW_NAME = '지금';
const CHANGING_SUFFIX = '에서 변경 중';
const NAME_SEPARATOR = ' · ';
const UNNAMED = '이름 없음';

/** 비교 양쪽 */
export interface CompareSides {
  from: VersionSide;
  to: VersionSide;
}

export interface ChangeGroup {
  anchorKind: AnchorKind;
  changes: VersionChange[];
}

/** 무리 순서: 문서 종류마다 위에서 아래로 읽는 순서(PRD 절 → FR, 화면 → 요소 → 설명 핀) */
const GROUP_ORDER: readonly AnchorKind[] = [
  AnchorKind.enum.section,
  AnchorKind.enum.requirement,
  AnchorKind.enum.ia_node,
  AnchorKind.enum.policy_row,
  AnchorKind.enum.flow_step,
  AnchorKind.enum.screen,
  AnchorKind.enum.screen_element,
  AnchorKind.enum.description_pin,
];

/** 종류별 바뀐 곳 수(거르기 칩) */
export function countByKind(
  changes: readonly VersionChange[],
): Record<VersionChangeKind, number> {
  const counts = Object.fromEntries(
    VersionChangeKind.options.map((kind) => [kind, 0]),
  ) as Record<VersionChangeKind, number>;
  for (const change of changes) {
    counts[change.kind] += 1;
  }
  return counts;
}

/** 거른 바뀐 곳을 anchor 종류별로 묶는다. 빈 무리는 뺀다 */
export function groupChanges(
  changes: readonly VersionChange[],
  filter: CompareFilter,
): ChangeGroup[] {
  const shown = changes.filter(
    (change) => filter === ALL_CHANGES || change.kind === filter,
  );
  return GROUP_ORDER.map((anchorKind) => ({
    anchorKind,
    changes: shown.filter((change) => change.anchorKind === anchorKind),
  })).filter((group) => group.changes.length > 0);
}

/** "코드 · 이름". 둘 다 비면 "이름 없음" */
export function changeName({
  code,
  label,
}: Pick<VersionChange, 'code' | 'label'>): string {
  const parts = [code ?? '', label].filter((part) => part !== '');
  return parts.length === 0 ? UNNAMED : parts.join(NAME_SEPARATOR);
}

/** 비교 쪽 고르기 목록: 최신 번호가 위인 태그들 아래 "지금"(현재 버전에서 변경 중) */
export function sideOptions(
  versions: readonly VersionItem[],
): { value: VersionSide; label: string }[] {
  const current = versions.find((version) => version.current);
  const nowLabel = current
    ? `${NOW_NAME}${NAME_SEPARATOR}${versionName(current.label)}${CHANGING_SUFFIX}`
    : NOW_NAME;
  return [
    { value: VERSION_NOW, label: nowLabel },
    ...versions.map((version) => ({
      value: version.id,
      label: versionName(version.label),
    })),
  ];
}

/** 행의 `비교`: 바로 아래 번호(직전 태그) → 이 태그. 첫 태그면 null */
export function previousTagSides(
  versions: readonly VersionItem[],
  versionId: string,
): CompareSides | null {
  const index = versions.findIndex((version) => version.id === versionId);
  const previous = index < 0 ? undefined : versions[index + 1];
  return previous ? { from: previous.id, to: versionId } : null;
}

/** 비교 머리 `이 버전으로 복원`(C15-2): "이후" 쪽이 태그이고 현재 버전이 아니면 그 버전, 아니면 null */
export function restorableAfter(
  versions: readonly VersionItem[],
  { to }: CompareSides,
): VersionItem | null {
  if (to === VERSION_NOW) {
    return null;
  }
  const version = versions.find(({ id }) => id === to);
  return version && !version.current ? version : null;
}

/** 목록 맨 위 `지금과 비교`: 현재 버전 → 지금. 현재 버전이 없으면 null */
export function currentToNowSides(
  versions: readonly VersionItem[],
): CompareSides | null {
  const current = versions.find((version) => version.current);
  return current ? { from: current.id, to: VERSION_NOW } : null;
}
