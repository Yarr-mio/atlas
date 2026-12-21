/**
 * 개발 문서 경로 규칙(D-2). 서버가 `(레포, 브랜치, 카테고리, 제목)`으로 경로를 정하고 웹은 파일명 미리보기에 쓴다.
 * `<branch-slug>/<카테고리>/YYYY-MM-DD-<slug>`, 파일명은 프로젝트 안에서 유일하고 같으면 `-2` · `-3`을 붙인다
 */

/** 브랜치 폴더 카테고리(D-2). 값은 DB enum, 화면 · 경로는 DEV_DOC_CATEGORY_LABEL */
export const DEV_DOC_CATEGORIES = [
  'design',
  'plan',
  'work_log',
  'troubleshooting',
  'adr',
] as const;
export type DevDocCategoryValue = (typeof DEV_DOC_CATEGORIES)[number];

/** 경로 · 트리에 보이는 카테고리 이름(vault 구조와 같다) */
export const DEV_DOC_CATEGORY_LABEL: Readonly<
  Record<DevDocCategoryValue, string>
> = {
  design: 'Design',
  plan: 'Plan',
  work_log: 'Work-log',
  troubleshooting: 'Troubleshooting',
  adr: 'ADR',
};

/** 공통 고정 문서 종류(CM-1 · D-14). 프로젝트에 하나씩, 트리에서도 이 순서 */
export const FIXED_DEV_DOC_KINDS = [
  'api_spec',
  'erd',
  'architecture',
  'environment',
] as const;
export type FixedDevDocKind = (typeof FIXED_DEV_DOC_KINDS)[number];

/** 고정 문서 이름 = 파일명(`공통/<종류 이름>`, D-2) */
export const FIXED_DEV_DOC_NAME: Readonly<Record<FixedDevDocKind, string>> = {
  api_spec: 'API 명세',
  erd: 'ERD',
  architecture: '아키텍처 개요',
  environment: '환경 · 배포',
};

/** 공통 고정 문서 이름(D-5 · D-14). 다른 문서가 쓸 수 없다 */
export const DEV_DOC_RESERVED_NAMES: readonly string[] =
  FIXED_DEV_DOC_KINDS.map((kind) => FIXED_DEV_DOC_NAME[kind]);

export function isFixedDevDocKind(kind: string): kind is FixedDevDocKind {
  return (FIXED_DEV_DOC_KINDS as readonly string[]).includes(kind);
}

/** 공통 문서 경로의 첫 칸(D-2). 공통 문서는 레포 · 브랜치에 속하지 않는다 */
export const COMMON_DEV_DOC_FOLDER = '공통';

/** 파일명 날짜를 정하는 시간대. 팀이 한국에 있어 서울 날짜를 쓴다 */
export const DEV_DOC_TIME_ZONE = 'Asia/Seoul';
export const DEV_DOC_SLUG_MAX = 80;
/** 제목에 파일명으로 쓸 글자가 하나도 없을 때 */
export const DEV_DOC_SLUG_FALLBACK = '문서';
/** 같은 파일명이 있을 때 붙이는 첫 번호 */
export const DEV_DOC_SUFFIX_START = 2;

const BRANCH_SEPARATOR = /\//g;
const SLUG_SEPARATOR = '-';
const NOT_SLUG_CHAR = /[^\p{L}\p{N}_.-]+/gu;
const REPEATED_SEPARATOR = /-{2,}/g;
const EDGE_SEPARATOR = /^[-.]+|[-.]+$/g;

/** 브랜치 이름의 `/`를 `-`로(D-2). `feat/21-chat-api` → `feat-21-chat-api` */
export function devBranchSlug(branchName: string): string {
  return branchName.replace(BRANCH_SEPARATOR, SLUG_SEPARATOR);
}

/** 제목 → 파일명 slug. 한글은 그대로, 영문은 소문자, 파일명에 못 쓰는 글자와 공백은 `-` */
export function devDocTitleSlug(title: string): string {
  const slug = [...cleanSlug(title)].slice(0, DEV_DOC_SLUG_MAX).join('');
  const trimmed = slug.replace(EDGE_SEPARATOR, '');
  return trimmed === '' ? DEV_DOC_SLUG_FALLBACK : trimmed;
}

function cleanSlug(title: string): string {
  return title
    .normalize('NFC')
    .toLowerCase()
    .replace(NOT_SLUG_CHAR, SLUG_SEPARATOR)
    .replace(REPEATED_SEPARATOR, SLUG_SEPARATOR)
    .replace(EDGE_SEPARATOR, '');
}

/** 고정 문서 이름과 slug가 같은 제목은 쓸 수 없다(`erd` · `환경 배포` 포함) */
export function isReservedDevDocTitle(title: string): boolean {
  const slug = devDocTitleSlug(title);
  return DEV_DOC_RESERVED_NAMES.some((name) => devDocTitleSlug(name) === slug);
}

/** 그 시각의 서울 날짜 `YYYY-MM-DD` */
export function devDocDate(at: Date, timeZone = DEV_DOC_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** 번호를 붙이기 전 파일명 `YYYY-MM-DD-<slug>` */
export function devDocBaseFileName(date: string, title: string): string {
  return `${date}${SLUG_SEPARATOR}${devDocTitleSlug(title)}`;
}

/** 이미 쓰인 파일명이면 `-2` · `-3` …을 붙여 비어 있는 첫 이름을 고른다 */
export function devDocUniqueFileName(
  base: string,
  taken: ReadonlySet<string>,
): string {
  if (!taken.has(base)) {
    return base;
  }
  let suffix = DEV_DOC_SUFFIX_START;
  while (taken.has(`${base}${SLUG_SEPARATOR}${suffix}`)) {
    suffix += 1;
  }
  return `${base}${SLUG_SEPARATOR}${suffix}`;
}

export interface DevDocPathParts {
  branchSlug: string;
  category: DevDocCategoryValue;
  fileName: string;
}

/** 브랜치 폴더 문서 경로 `<branch-slug>/<카테고리>/<파일명>` */
export function devDocPath({
  branchSlug,
  category,
  fileName,
}: DevDocPathParts): string {
  return [branchSlug, DEV_DOC_CATEGORY_LABEL[category], fileName].join('/');
}

/** 공통 문서 경로 `공통/<파일명>`(고정 문서는 종류 이름, 자유 문서는 `YYYY-MM-DD-<slug>`) */
export function commonDevDocPath(fileName: string): string {
  return [COMMON_DEV_DOC_FOLDER, fileName].join('/');
}
