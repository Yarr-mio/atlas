import type { LinkTarget, QaCase, UpdateQaCaseInput } from '@polaris/schema';
import type { CreateQaCaseForm } from '@/features/qa/lib/create-input';
import { QA_REF_KIND, refLabels } from '@/features/qa/lib/create-refs';

function targetKeys(targets: readonly LinkTarget[]): string[] {
  return targets.map((target) => `${target.documentId}:${target.itemKey}`);
}

/** 순서와 무관한 비교 */
function sameItems(left: readonly string[], right: readonly string[]): boolean {
  const others = new Set(right);
  return left.length === right.length && left.every((id) => others.has(id));
}

/** 서버에서 값을 비우는 null로 바꾼 빈 칸 */
function textOrNull(value: string): string | null {
  const text = value.trim();
  return text === '' ? null : text;
}

/** 저장된 QA 건으로 채운 수정 창의 첫 값 */
export function formFromQaCase(item: QaCase): CreateQaCaseForm {
  return {
    name: item.name,
    targets: item.targets,
    refs: [...new Set(item.refs)].map((label) => ({
      kind: QA_REF_KIND.saved,
      id: label,
      label,
    })),
    assigneeIds: item.assignees.map((person) => person.userId),
    dueOn: item.dueOn ?? '',
    scale: item.scale,
    build: item.build ?? '',
  };
}

function changedTexts(
  before: CreateQaCaseForm,
  after: CreateQaCaseForm,
): UpdateQaCaseInput {
  const name = after.name.trim();
  const dueOn = textOrNull(after.dueOn);
  const build = textOrNull(after.build);
  return {
    ...(name === before.name ? {} : { name }),
    ...(after.scale === before.scale ? {} : { scale: after.scale }),
    ...(dueOn === textOrNull(before.dueOn) ? {} : { dueOn }),
    ...(build === textOrNull(before.build) ? {} : { build }),
  };
}

/** 서버가 받지 않는 삭제된 기획 항목을 뺀 목록 변경 */
function changedLists(
  before: CreateQaCaseForm,
  after: CreateQaCaseForm,
): UpdateQaCaseInput {
  const refs = refLabels(after.refs);
  const targets = after.targets
    .filter((target) => !target.deleted)
    .map(({ documentId, itemKey }) => ({ documentId, itemKey }));
  return {
    ...(sameItems(before.assigneeIds, after.assigneeIds)
      ? {}
      : { assigneeIds: [...after.assigneeIds] }),
    ...(sameItems(refLabels(before.refs), refs) ? {} : { refs }),
    ...(sameItems(targetKeys(before.targets), targetKeys(after.targets))
      ? {}
      : { targets }),
  };
}

/** 달라진 칸만 담은 수정 요청 또는 변경이 없을 때의 null */
export function changedQaCaseInput(
  before: CreateQaCaseForm,
  after: CreateQaCaseForm,
): UpdateQaCaseInput | null {
  const input = {
    ...changedTexts(before, after),
    ...changedLists(before, after),
  };
  return Object.keys(input).length === 0 ? null : input;
}
