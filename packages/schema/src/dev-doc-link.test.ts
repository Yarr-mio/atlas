import { describe, expect, it } from 'vitest';
import { AddDevDocExternalLinkInput, parseGitHubLink } from './dev-doc-link.ts';

describe('GitHub PR · 이슈 주소 읽기(D-6)', () => {
  it('PR · 이슈 번호와 레포를 읽고 주소를 맞춘다', () => {
    expect(
      parseGitHubLink('https://github.com/Org/Atlas-Web/pull/42/files#diff'),
    ).toEqual({
      kind: 'github_pr',
      owner: 'org',
      name: 'atlas-web',
      number: 42,
      url: 'https://github.com/org/atlas-web/pull/42',
    });
    expect(
      parseGitHubLink(' https://github.com/org/api/issues/7 '),
    ).toMatchObject({
      kind: 'github_issue',
      number: 7,
    });
  });

  it('GitHub PR · 이슈가 아니면 받지 않는다', () => {
    for (const url of [
      'https://gitlab.com/org/api/issues/7',
      'https://github.com/org/api',
      'https://github.com/org/api/pull/abc',
      'github.com/org/api/pull/1',
    ]) {
      expect(parseGitHubLink(url)).toBeNull();
      expect(AddDevDocExternalLinkInput.safeParse({ url }).success).toBe(false);
    }
  });
});
