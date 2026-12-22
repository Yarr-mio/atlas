import type { CreateQaCaseInput, QaCaseScale } from '@polaris/schema';

export interface CreateQaCaseForm {
  name: string;
  target: string;
  branch: string;
  assigneeIds: readonly string[];
  dueOn: string;
  scale: QaCaseScale;
  build: string;
}

/** 브랜치, 빌드, 마감이 비면 해당 칸을 빼며 테스트 대상은 보내지 않음 */
export function createQaCaseBody(form: CreateQaCaseForm): CreateQaCaseInput {
  const branch = form.branch.trim();
  const build = form.build.trim();
  const dueOn = form.dueOn.trim();
  return {
    name: form.name.trim(),
    assigneeIds: [...form.assigneeIds],
    scale: form.scale,
    ...(dueOn === '' ? {} : { dueOn }),
    ...(build === '' ? {} : { build }),
    ...(branch === '' ? {} : { refs: [branch] }),
  };
}

export function canSubmitCreate(form: CreateQaCaseForm): boolean {
  return form.name.trim() !== '' && form.assigneeIds.length > 0;
}
