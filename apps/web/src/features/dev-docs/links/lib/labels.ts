import type { DevDocExternalLinkKind, DocumentVariant } from '@polaris/schema';

export const EXTERNAL_KIND_LABEL: Readonly<
  Record<DevDocExternalLinkKind, string>
> = {
  github_pr: 'PR',
  github_issue: '이슈',
};

export const BACKLINK_VARIANT_LABEL: Readonly<Record<DocumentVariant, string>> =
  {
    human: '사람용',
    agent: 'AI용',
    structured: '본문',
  };
