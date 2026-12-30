import { SCREEN_NODE_LABEL } from '@polaris/doc-model';
import {
  SCREEN_DESCRIPTION_TYPE,
  ScreenClickAction,
  type ScreenEditOp,
  ScreenNodeType,
  ScreenSpecType,
} from '@polaris/schema';
import {
  type FieldChange,
  filledText,
} from '@/modules/document/content-change.ts';
import {
  type OpChangeReaders,
  type PlanningOpReader,
  removedText,
} from '@/modules/planning-proposal/planning-op-reader.ts';
import {
  collectDeleteClosure,
  currentStartFrameId,
} from '@/modules/planning-proposal/planning-ops-screen-closure.ts';
import { clipSummary } from '@/modules/planning-proposal/planning-summary-text.ts';

const T = ScreenSpecType.enum;
const START_LABEL = '시작 화면';
const NEW_FRAME = '새 화면';
const DESCRIPTION_LABEL = '디스크립션';
const ADD_NODE = 'add_node';

type AddNodeOp = Extract<ScreenEditOp, { op: 'add_node' }>;

/** ref는 AI가 정하는 글이라 있는 항목의 id와 같을 수 있다. 항목 id(uuid)와 겹치지 않게 구분한다 */
const refKey = (ref: string | undefined) =>
  ref === undefined ? undefined : `ref:${ref}`;

/** 같은 요청에서 만드는 노드의 ref → 이름. 문서에 아직 없어 연산에서 읽는다 */
export function addedNodeNames(
  ops: readonly { readonly op: string }[],
): ReadonlyMap<string, string> {
  return new Map(
    (ops as readonly ScreenEditOp[]).flatMap((op) => {
      const key = op.op === ADD_NODE ? refKey(op.ref) : undefined;
      if (op.op !== ADD_NODE || key === undefined) {
        return [];
      }
      const { type, name, text, screenId } = op;
      const shown = clipSummary(name) ?? clipSummary(text ?? screenId);
      return [[key, shown ?? `이름 없는 ${SCREEN_NODE_LABEL[type]}`] as const];
    }),
  );
}

/** 동작 없음은 칸을 비운다 */
const storedClick = (action: ScreenClickAction | undefined) =>
  action === ScreenClickAction.enum.none ? null : action;

/** 시작 화면은 문서에 하나뿐인 칸이다. 비어 있으면 추가, 있던 것을 바꾸면 수정, 해제하면 삭제(#518) */
function startChange(
  reader: PlanningOpReader,
  after: string | null,
): FieldChange {
  const current = currentStartFrameId(reader.doc);
  return {
    label: START_LABEL,
    before: current === null ? null : reader.nameOf(current),
    after,
  };
}

function addedNode(op: AddNodeOp, reader: PlanningOpReader): FieldChange[] {
  const { type, name, text, screenId, screenPath, asset, points } = op;
  const changes = reader.added(type, {
    type,
    name,
    text,
    screenId,
    screenPath,
    asset,
    points,
    parent: refKey(op.parentRef) ?? op.parent,
    ...op.rect,
    ...op.design,
    clickAction: storedClick(op.clickAction),
    clickTarget: refKey(op.clickTargetRef) ?? op.clickTarget,
  });
  return op.start === true
    ? [...changes, startChange(reader, name ?? screenId ?? NEW_FRAME)]
    : changes;
}

const stringOf = (value: unknown) => (typeof value === 'string' ? value : '');

/** 지워질 노드 · 디스크립션마다 한 줄(하위 포함) */
function removedNodes(
  nodeIds: readonly string[],
  reader: PlanningOpReader,
): FieldChange[] {
  return [...collectDeleteClosure(reader.doc, nodeIds)].flatMap((id) => {
    const { type, name, text, title, body } = reader.fieldsOf(id);
    if (type === SCREEN_DESCRIPTION_TYPE) {
      const lines = [title, body].map(stringOf).filter((line) => line !== '');
      return [removedText(DESCRIPTION_LABEL, filledText(lines.join('\n')))];
    }
    const node = ScreenNodeType.safeParse(type);
    return node.success
      ? [
          removedText(
            SCREEN_NODE_LABEL[node.data],
            filledText(stringOf(text)) ?? stringOf(name),
          ),
        ]
      : [];
  });
}

export const SCREEN_OP_CHANGES: OpChangeReaders<ScreenEditOp> = {
  add_description: ({ title, body }, reader) =>
    reader.added(SCREEN_DESCRIPTION_TYPE, { title, body }),
  update_description: ({ descriptionId, title, body }, reader) =>
    reader.updated(descriptionId, { title, body }),
  delete_description: ({ descriptionId }, reader) =>
    reader.removed(descriptionId),
  add_state: ({ name, kind }, reader) =>
    reader.added(T.screen_state, { name, kind }),
  update_state: ({ stateId, name, kind }, reader) =>
    reader.updated(stateId, { name, kind }),
  delete_state: ({ stateId }, reader) => reader.removed(stateId),
  add_feature: ({ fields }, reader) => reader.added(T.feature_spec, fields),
  update_feature: ({ featureId, fields }, reader) =>
    reader.updated(featureId, fields),
  add_acceptance: ({ fields }, reader) =>
    reader.added(T.acceptance_criterion, fields),
  update_acceptance: ({ acceptanceId, fields }, reader) =>
    reader.updated(acceptanceId, fields),
  delete_acceptance: ({ acceptanceId }, reader) => reader.removed(acceptanceId),
  add_node: addedNode,
  update_node: ({ nodeId, rect, patch }, reader) =>
    reader.updated(nodeId, { ...rect, ...patch }),
  move_node: ({ nodeId, parent, index }, reader) => [
    ...reader.updated(nodeId, { parent }),
    ...(index === undefined
      ? []
      : [
          {
            label: '순서',
            before: null,
            after: `${index + 1}번째`,
            isProperty: true,
          },
        ]),
  ],
  set_click_action: ({ nodeId, action, target }, reader) =>
    reader.updated(nodeId, {
      clickAction: storedClick(action),
      clickTarget: target ?? null,
    }),
  set_start_screen: ({ frameId }, reader) => [
    startChange(reader, frameId === null ? null : reader.nameOf(frameId)),
  ],
  delete_nodes: ({ nodeIds }, reader) => removedNodes(nodeIds, reader),
};
