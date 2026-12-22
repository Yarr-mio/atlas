import {
  type CreateIssueInput,
  ISSUE_PRIORITY_DEFAULT,
  ISSUE_STATUS_DEFAULT,
  type IssueLinkTargetInput,
  IssueTitle,
  type IssuePriority,
  type IssueStatus,
} from '@polaris/schema';

/** 만든 뒤 이을 것 하나(개발 문서 · 기획 항목)와 창에 보일 이름 */
export interface PendingLink {
  target: IssueLinkTargetInput;
  label: string;
}

export interface NewIssueForm {
  title: string;
  bodyMd: string;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeIds: string[];
  labelIds: string[];
  /** 상위 이슈 번호. 없으면 null */
  parentNumber: number | null;
  links: PendingLink[];
}

export const EMPTY_ISSUE_FORM: NewIssueForm = {
  title: '',
  bodyMd: '',
  status: ISSUE_STATUS_DEFAULT,
  priority: ISSUE_PRIORITY_DEFAULT,
  assigneeIds: [],
  labelIds: [],
  parentNumber: null,
  links: [],
};

export function canSubmitIssue(form: NewIssueForm): boolean {
  return IssueTitle.safeParse(form.title).success;
}

/** 창 값 → POST /issues 본문(연결은 만든 뒤 따로 잇는다) */
export function createIssueBody({
  links: _links,
  ...form
}: NewIssueForm): CreateIssueInput {
  return { ...form, title: form.title.trim() };
}

const sameTarget = (a: PendingLink, b: PendingLink) =>
  JSON.stringify(a.target) === JSON.stringify(b.target);

/** 이을 것을 더한다. 이미 고른 대상이면 그대로 */
export function withLink(form: NewIssueForm, link: PendingLink): NewIssueForm {
  return form.links.some((item) => sameTarget(item, link))
    ? form
    : { ...form, links: [...form.links, link] };
}

export function withoutLink(
  form: NewIssueForm,
  link: PendingLink,
): NewIssueForm {
  return {
    ...form,
    links: form.links.filter((item) => !sameTarget(item, link)),
  };
}

/** 여러 개 고르는 칸의 글: `민석` · `민석 외 1`. 없으면 null */
export function pickedSummary(names: readonly string[]): string | null {
  const [first, ...rest] = names;
  if (first === undefined) {
    return null;
  }
  return rest.length === 0 ? first : `${first} 외 ${rest.length}`;
}
