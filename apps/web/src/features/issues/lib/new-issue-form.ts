import {
  type CreateIssueInput,
  ISSUE_PRIORITY_DEFAULT,
  ISSUE_STATUS_DEFAULT,
  IssueTitle,
  type IssuePriority,
  type IssueStatus,
} from '@polaris/schema';

/** 고르지 않음(라벨 · 상위 이슈) */
export const NONE = '';

export interface NewIssueForm {
  title: string;
  bodyMd: string;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeIds: string[];
  labelId: string;
  /** 상위 이슈 번호(글자). 없으면 NONE */
  parentNumber: string;
}

export const EMPTY_ISSUE_FORM: NewIssueForm = {
  title: '',
  bodyMd: '',
  status: ISSUE_STATUS_DEFAULT,
  priority: ISSUE_PRIORITY_DEFAULT,
  assigneeIds: [],
  labelId: NONE,
  parentNumber: NONE,
};

export function canSubmitIssue(form: NewIssueForm): boolean {
  return IssueTitle.safeParse(form.title).success;
}

/** 창 값 → POST /issues 본문 */
export function createIssueBody(form: NewIssueForm): CreateIssueInput {
  return {
    title: form.title.trim(),
    bodyMd: form.bodyMd,
    status: form.status,
    priority: form.priority,
    assigneeIds: form.assigneeIds,
    labelIds: form.labelId === NONE ? [] : [form.labelId],
    parentNumber: form.parentNumber === NONE ? null : Number(form.parentNumber),
  };
}
