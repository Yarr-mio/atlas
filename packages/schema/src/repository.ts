import { z } from 'zod';
import { ProjectParam } from './project.ts';

export const REPOSITORY_ALIAS_MIN = 2;
export const REPOSITORY_ALIAS_MAX = 12;

/** GitHub 계정 이름 규칙: 영문 · 숫자 · 하이픈, 39자 이하, 하이픈으로 시작하지 않음 */
const OWNER_PATTERN = '[a-z0-9][a-z0-9-]{0,38}';
/** GitHub 레포 이름 규칙: 영문 · 숫자 · `.` · `_` · `-`, 100자 이하 */
const NAME_PATTERN = '[a-z0-9._-]{1,100}';
const FULL_NAME_PATTERN = new RegExp(`^${OWNER_PATTERN}/${NAME_PATTERN}$`);
const FULL_NAME_SEPARATOR = '/';

/** 레포 연결 방식(D-13). W11은 수동 등록, GitHub App(W15)이 같은 행을 github_app으로 바꾼다 */
export const RepositorySource = z.enum(['manual', 'github_app']);
export type RepositorySource = z.infer<typeof RepositorySource>;

/** `owner/name`. GitHub 이름은 대소문자를 가리지 않아 소문자로 맞춘다 */
export const RepositoryFullName = z
  .string()
  .trim()
  .toLowerCase()
  .regex(FULL_NAME_PATTERN);
export type RepositoryFullName = z.infer<typeof RepositoryFullName>;

/** 레포 별칭(FE · BE). 프로젝트 안에서 유일하다(D-13) */
export const RepositoryAlias = z
  .string()
  .trim()
  .min(REPOSITORY_ALIAS_MIN)
  .max(REPOSITORY_ALIAS_MAX);
export type RepositoryAlias = z.infer<typeof RepositoryAlias>;

/** `owner/name`을 둘로 나눈다. 검증을 통과한 값만 넣는다 */
export function splitRepositoryFullName(fullName: RepositoryFullName): {
  owner: string;
  name: string;
} {
  const [owner = '', name = ''] = fullName.split(FULL_NAME_SEPARATOR);
  return { owner, name };
}

export function repositoryFullName(owner: string, name: string): string {
  return `${owner}${FULL_NAME_SEPARATOR}${name}`;
}

export const RepositoryParam = ProjectParam.extend({
  repositoryId: z.uuid(),
});
export type RepositoryParam = z.infer<typeof RepositoryParam>;

export const CreateRepositoryInput = z.object({
  fullName: RepositoryFullName,
  alias: RepositoryAlias,
});
export type CreateRepositoryInput = z.infer<typeof CreateRepositoryInput>;

export const UpdateRepositoryInput = z.object({ alias: RepositoryAlias });
export type UpdateRepositoryInput = z.infer<typeof UpdateRepositoryInput>;

/** 프로젝트에 연결한 레포 하나(F09 · D10) */
export const ProjectRepository = z.object({
  id: z.uuid(),
  owner: z.string(),
  name: z.string(),
  fullName: z.string(),
  alias: z.string(),
  source: RepositorySource,
  createdAt: z.iso.datetime(),
});
export type ProjectRepository = z.infer<typeof ProjectRepository>;

/** 이 프로젝트의 GitHub App 설정(F09) */
export const ProjectGitHubApp = z.object({
  /** GitHub의 App 설치 · 설정 주소 */
  url: z.url(),
  /** 브랜치 · PR 이벤트로 이슈 상태를 자동으로 바꾼다(I-8) */
  issueAutoTransition: z.boolean(),
});
export type ProjectGitHubApp = z.infer<typeof ProjectGitHubApp>;

/** 등록한 순서 */
export const ProjectRepositoryList = z.object({
  items: z.array(ProjectRepository),
  /** 서버에 GitHub App 설정이 없으면 null(수동 등록만) */
  githubApp: ProjectGitHubApp.nullable(),
});
export type ProjectRepositoryList = z.infer<typeof ProjectRepositoryList>;

/** 레포가 이 수 이상일 때만 레포 구분 UI(트리 머리 · 경로 별칭 · 필터 칩)를 보인다(D-13 · Q8) */
export const REPOSITORY_SPLIT_MIN = 2;

export function showsRepositorySplit(repositoryCount: number): boolean {
  return repositoryCount >= REPOSITORY_SPLIT_MIN;
}
