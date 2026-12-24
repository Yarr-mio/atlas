import { z } from 'zod';
import { DevDocParam } from './dev-doc.ts';
import { GITHUB_LINK_FORMAT_MESSAGE, parseGitHubLink } from './dev-doc-link.ts';
import { PullRequestSummary } from './github-pull-request.ts';
import { IssueParam, IssueStatus } from './issue.ts';
import { LinkTarget, LinkTargetRef } from './link-target.ts';

/**
 * 이슈 연결(I-9 · E04 연결 탭): 개발 문서 · 기획 항목 · GitHub PR · 이슈 URL은 issue_link, 브랜치 폴더는
 * issue_branch(이름에 이 이슈의 키가 있으면 자동, I-6)
 */
export const IssueLinkKind = z.enum([
  'dev_doc',
  'planning',
  'branch',
  'github_pr',
  'github_issue',
]);
export type IssueLinkKind = z.infer<typeof IssueLinkKind>;

/** 연결 추가의 대상 종류(GitHub는 URL로 PR · 이슈를 가린다) */
export const IssueLinkTargetKind = {
  DevDoc: 'dev_doc',
  Planning: 'planning',
  Branch: 'branch',
  GitHub: 'github',
} as const;

/** 연결할 대상 하나. GitHub는 URL에서 PR · 이슈를 읽는다(parseGitHubLink) */
export const IssueLinkTargetInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(IssueLinkTargetKind.DevDoc),
    devDocId: z.uuid(),
  }),
  z.object({
    kind: z.literal(IssueLinkTargetKind.Planning),
    anchor: LinkTargetRef,
  }),
  z.object({
    kind: z.literal(IssueLinkTargetKind.Branch),
    devBranchId: z.uuid(),
  }),
  z.object({
    kind: z.literal(IssueLinkTargetKind.GitHub),
    url: z
      .string()
      .trim()
      .refine(
        (url) => parseGitHubLink(url) !== null,
        GITHUB_LINK_FORMAT_MESSAGE,
      ),
  }),
]);
export type IssueLinkTargetInput = z.infer<typeof IssueLinkTargetInput>;

/** `POST /issues/:number/links` */
export const AddIssueLinkInput = z.object({ target: IssueLinkTargetInput });
export type AddIssueLinkInput = z.infer<typeof AddIssueLinkInput>;

const LinkBase = {
  /** 떼기에 쓰는 id(브랜치 폴더는 그 폴더 id) */
  id: z.uuid(),
  /** 대상이 휴지통 · 삭제되어 "삭제됨"으로 보인다 */
  deleted: z.boolean(),
};

export const IssueLink = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(IssueLinkKind.enum.dev_doc),
    ...LinkBase,
    devDocId: z.uuid(),
    title: z.string(),
  }),
  z.object({
    kind: z.literal(IssueLinkKind.enum.planning),
    ...LinkBase,
    target: LinkTarget,
  }),
  z.object({
    kind: z.literal(IssueLinkKind.enum.branch),
    ...LinkBase,
    name: z.string(),
    /** 레포 별칭(FE · BE). 레포가 없는 프로젝트면 null */
    repository: z.string().nullable(),
    /** 이름에 이 이슈의 키가 있어 자동으로 이었다(I-6) */
    auto: z.boolean(),
  }),
  z.object({
    kind: z.enum([
      IssueLinkKind.enum.github_pr,
      IssueLinkKind.enum.github_issue,
    ]),
    ...LinkBase,
    url: z.string(),
    /** `owner/name#번호` */
    title: z.string(),
    number: z.number().int().positive(),
    /** PR 상태. GitHub App으로 이은 레포의 PR이 아니거나 아직 읽지 못했으면 null */
    pullRequest: PullRequestSummary.nullable(),
  }),
]);
export type IssueLink = z.infer<typeof IssueLink>;

export const IssueLinkList = z.object({ items: z.array(IssueLink) });
export type IssueLinkList = z.infer<typeof IssueLinkList>;

export const IssueLinkParam = IssueParam.extend({ linkId: z.uuid() });
export type IssueLinkParam = z.infer<typeof IssueLinkParam>;

/** 개발 문서 속성 패널의 `이슈` 줄(I-9 역조회): 이 문서를 잇거나 이 문서의 브랜치 폴더를 이은 이슈 */
export const LinkedIssue = z.object({
  number: z.number().int().positive(),
  key: z.string(),
  title: z.string(),
  status: IssueStatus,
});
export type LinkedIssue = z.infer<typeof LinkedIssue>;

export const LinkedIssueList = z.object({ items: z.array(LinkedIssue) });
export type LinkedIssueList = z.infer<typeof LinkedIssueList>;

export const DevDocIssuesParam = DevDocParam;
export type DevDocIssuesParam = z.infer<typeof DevDocIssuesParam>;
