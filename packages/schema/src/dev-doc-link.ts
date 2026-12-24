import { z } from 'zod';
import { DevDocParam, DocumentVariant } from './dev-doc.ts';
import { PullRequestSummary } from './github-pull-request.ts';

/** 백링크 하나: 이 문서를 링크한 문서와, 링크가 든 버전들(D-5: 두 버전 합산) */
export const DevDocBacklink = z.object({
  devDocId: z.uuid(),
  title: z.string(),
  fileName: z.string(),
  variants: z.array(DocumentVariant),
});
export type DevDocBacklink = z.infer<typeof DevDocBacklink>;

export const DevDocBacklinkList = z.object({ items: z.array(DevDocBacklink) });
export type DevDocBacklinkList = z.infer<typeof DevDocBacklinkList>;

/** 외부 링크 종류(D-6 1단계): GitHub PR · 이슈 */
export const DevDocExternalLinkKind = z.enum(['github_pr', 'github_issue']);
export type DevDocExternalLinkKind = z.infer<typeof DevDocExternalLinkKind>;

export interface ParsedGitHubLink {
  kind: DevDocExternalLinkKind;
  owner: string;
  name: string;
  number: number;
  /** 정규화한 주소 `https://github.com/<owner>/<name>/<pull|issues>/<번호>` */
  url: string;
}

const GITHUB_LINK =
  /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)\/(pull|issues)\/(\d+)(?:[/?#].*)?$/i;
const GITHUB_PATH_KIND: Readonly<Record<string, DevDocExternalLinkKind>> = {
  pull: DevDocExternalLinkKind.enum.github_pr,
  issues: DevDocExternalLinkKind.enum.github_issue,
};

/** GitHub PR · 이슈 URL을 읽는다. 레포 이름은 소문자로 맞춘다(W11-01 레포 등록과 같게). 아니면 null */
export function parseGitHubLink(url: string): ParsedGitHubLink | null {
  const match = GITHUB_LINK.exec(url.trim());
  if (match === null) {
    return null;
  }
  const [, owner, name, path, number] = match;
  const kind = GITHUB_PATH_KIND[path!.toLowerCase()]!;
  const lowerOwner = owner!.toLowerCase();
  const lowerName = name!.toLowerCase();
  return {
    kind,
    owner: lowerOwner,
    name: lowerName,
    number: Number(number),
    url: `https://github.com/${lowerOwner}/${lowerName}/${path!.toLowerCase()}/${number}`,
  };
}

export const GITHUB_LINK_FORMAT_MESSAGE =
  'GitHub PR · 이슈 주소(https://github.com/<owner>/<repo>/pull/<번호>)여야 합니다';

export const AddDevDocExternalLinkInput = z.object({
  url: z
    .string()
    .trim()
    .refine((url) => parseGitHubLink(url) !== null, GITHUB_LINK_FORMAT_MESSAGE),
});
export type AddDevDocExternalLinkInput = z.infer<
  typeof AddDevDocExternalLinkInput
>;

/** 문서에 붙인 PR · 이슈 */
export const DevDocExternalLink = z.object({
  id: z.uuid(),
  kind: DevDocExternalLinkKind,
  url: z.string(),
  /** `owner/name` */
  repository: z.string(),
  number: z.number().int().positive(),
  /** URL에서 얻은 표시 이름(`owner/name#번호`) */
  title: z.string(),
  /** 문서 레포와 다른 레포의 PR · 이슈(경고만, D-6) */
  otherRepository: z.boolean(),
  /** PR 상태. GitHub App으로 이은 레포의 PR이 아니거나 아직 읽지 못했으면 null */
  pullRequest: PullRequestSummary.nullable(),
  createdAt: z.iso.datetime(),
});
export type DevDocExternalLink = z.infer<typeof DevDocExternalLink>;

export const DevDocExternalLinkList = z.object({
  items: z.array(DevDocExternalLink),
});
export type DevDocExternalLinkList = z.infer<typeof DevDocExternalLinkList>;

export const DevDocExternalLinkParam = DevDocParam.extend({
  linkId: z.uuid(),
});
export type DevDocExternalLinkParam = z.infer<typeof DevDocExternalLinkParam>;

/**
 * 공통 고정 문서마다 `[[문서#이름]]`으로 가리킬 수 있는 이름(CM-4): 살아 있는 항목 이름 + 설명 글의 제목.
 * 여기 없는 이름을 가리키는 링크는 끊긴 링크다
 */
export const WikilinkNames = z.object({
  docs: z.array(z.object({ fileName: z.string(), names: z.array(z.string()) })),
});
export type WikilinkNames = z.infer<typeof WikilinkNames>;
