import { PlanningKind } from '@polaris/schema';

/** ⌘K 빈 상태의 최근 연 문서(IA-5 · IA-6). 기기별 값이라 브라우저 저장소에 둔다(최근 프로젝트와 같은 방식) */
const STORAGE_KEY = 'polaris.recent-documents';
export const RECENT_DOCUMENT_LIMIT = 5;

export interface RecentDocument {
  ws: string;
  projectKey: string;
  kind: PlanningKind;
}

function isRecentDocument(value: unknown): value is RecentDocument {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ws' in value &&
    typeof value.ws === 'string' &&
    'projectKey' in value &&
    typeof value.projectKey === 'string' &&
    'kind' in value &&
    PlanningKind.safeParse(value.kind).success
  );
}

export function sameDocument(a: RecentDocument, b: RecentDocument): boolean {
  return a.ws === b.ws && a.projectKey === b.projectKey && a.kind === b.kind;
}

/** 저장된 글 → 최근 문서 목록. 없거나 깨졌으면 빈 목록 */
export function parseRecentDocuments(raw: string | null): RecentDocument[] {
  if (raw === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter(isRecentDocument)
          .map(({ ws, projectKey, kind }) => ({ ws, projectKey, kind }))
      : [];
  } catch {
    return [];
  }
}

/** 연 문서를 맨 앞에 두고 같은 문서는 하나만 남긴다. 팀마다 RECENT_DOCUMENT_LIMIT개까지 */
export function rememberDocument(
  recent: readonly RecentDocument[],
  opened: RecentDocument,
): RecentDocument[] {
  const rest = recent.filter((item) => !sameDocument(item, opened));
  const sameTeam = rest.filter((item) => item.ws === opened.ws);
  const kept = new Set(sameTeam.slice(0, RECENT_DOCUMENT_LIMIT - 1));
  return [
    opened,
    ...rest.filter((item) => item.ws !== opened.ws || kept.has(item)),
  ];
}

/** 이 팀에서 지금 있는 프로젝트의 최근 문서만. 지운 프로젝트 · 다른 팀 기록은 뺀다 */
export function recentInTeam(
  recent: readonly RecentDocument[],
  ws: string,
  liveProjectKeys: ReadonlySet<string>,
): RecentDocument[] {
  return recent.filter(
    (item) => item.ws === ws && liveProjectKeys.has(item.projectKey),
  );
}

export function readRecentDocuments(): RecentDocument[] {
  try {
    return parseRecentDocuments(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

/** 저장소를 쓸 수 없으면(사생활 보호 모드 등) 기억하지 않는다 */
export function writeRecentDocuments(recent: readonly RecentDocument[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
  } catch {
    return;
  }
}
