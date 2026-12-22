import type {
  CreateQaCaseInput,
  LinkTarget,
  QaCaseScale,
} from '@polaris/schema';
import { refLabels, type QaRefPick } from '@/features/qa/lib/create-refs';

export interface CreateQaCaseForm {
  name: string;
  targets: readonly LinkTarget[];
  refs: readonly QaRefPick[];
  assigneeIds: readonly string[];
  dueOn: string;
  scale: QaCaseScale;
  build: string;
}

/** 빌드, 마감, 개발 문서 이름이 비면 해당 칸을 빼며 테스트 대상은 documentId와 itemKey만 보냄 */
export function createQaCaseBody(form: CreateQaCaseForm): CreateQaCaseInput {
  const build = form.build.trim();
  const dueOn = form.dueOn.trim();
  const refs = refLabels(form.refs);
  return {
    name: form.name.trim(),
    assigneeIds: [...form.assigneeIds],
    scale: form.scale,
    targets: form.targets.map((target) => ({
      documentId: target.documentId,
      itemKey: target.itemKey,
    })),
    ...(dueOn === '' ? {} : { dueOn }),
    ...(build === '' ? {} : { build }),
    ...(refs.length === 0 ? {} : { refs }),
  };
}

export function canSubmitCreate(form: CreateQaCaseForm): boolean {
  return form.name.trim() !== '' && form.assigneeIds.length > 0;
}
