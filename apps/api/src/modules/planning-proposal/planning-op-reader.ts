import {
  prdBodyJson,
  prdSectionBody,
  readablePrdBody,
  selectPrdSections,
  textBlocks,
  visibleDependents,
} from '@polaris/doc-model';
import {
  FlowItemType,
  IaItemType,
  type PrdEditOp,
  type PrdNode,
  ScreenSpecType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import type { FieldChange } from '@/modules/document/content-change.ts';
import {
  type ItemFields,
  itemFieldChanges,
} from '@/modules/document/item-field-changes.ts';
import { ITEM_FIELDS } from '@/modules/document/item-fields.ts';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';
import {
  type FindPolicyRow,
  policyRowFinder,
  refLabelOf,
} from '@/modules/planning-proposal/planning-summary-text.ts';

export type UpdateSectionOp = Extract<PrdEditOp, { op: 'update_section' }>;

/** 연산 이름 → 그 연산이 바꿀 칸 */
export type OpChangeReaders<Op extends { op: string }> = {
  [K in Op['op']]: (
    op: Extract<Op, { op: K }>,
    reader: PlanningOpReader,
  ) => FieldChange[];
};

const SectionMode = { Replace: 'replace' } as const;
const REF_ARROW = ' → ';

/** 상위와 함께 지워지는 항목 종류의 이름. 여기 없는 종류는 지울 내용에 적지 않는다 */
const DEPENDENT_LABEL: Readonly<Record<string, string>> = {
  [IaItemType.enum.ia_link]: '이동 연결',
  [FlowItemType.enum.flow_step]: '단계',
  [FlowItemType.enum.flow_edge]: '연결선',
  [FlowItemType.enum.flow_text]: '텍스트',
  [FlowItemType.enum.flow_memo]: '메모',
  [ScreenSpecType.enum.acceptance_criterion]: '인수 기준',
};

const withoutUndefined = (fields: ItemFields): ItemFields =>
  Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  );

const pick = (fields: ItemFields, keys: readonly string[]): ItemFields =>
  Object.fromEntries(keys.map((key) => [key, fields[key]]));

/** 없어질 내용 한 줄: 전만 있다 */
export const removedText = (
  label: string,
  before: string | null,
): FieldChange => ({ label, before, after: null });

/**
 * 연산이 바꿀 칸의 전 · 후를 읽는다. 문서는 고치지 않는다.
 * 하나로 여러 연산을 차례로 읽으면 앞 연산이 쓴 값을 뒤 연산의 이전 값으로 본다(제안을 수락한 뒤의 모습)
 */
export class PlanningOpReader {
  readonly doc: Y.Doc;
  readonly findPolicyRow: FindPolicyRow;
  private readonly refNames: ReadonlyMap<string, string>;
  private readonly writtenFields = new Map<string, ItemFields>();
  private readonly writtenSections = new Map<string, readonly PrdNode[]>();

  /** refNames: 같은 요청에서 만들어 아직 id가 없는 항목의 이름(addedNodeNames) */
  constructor(doc: Y.Doc, refNames: ReadonlyMap<string, string> = new Map()) {
    this.doc = doc;
    this.findPolicyRow = policyRowFinder(doc);
    this.refNames = refNames;
  }

  readonly nameOf = (id: string): string =>
    this.refNames.get(id) ?? refLabelOf(this.doc, id, this.findPolicyRow);

  added(type: string, fields: ItemFields): FieldChange[] {
    return itemFieldChanges(
      type,
      { before: {}, after: withoutUndefined(fields) },
      this.nameOf,
    );
  }

  updated(id: string, patch: ItemFields): FieldChange[] {
    const after = withoutUndefined(patch);
    const fields = this.fieldsOf(id);
    this.writtenFields.set(id, { ...this.writtenFields.get(id), ...after });
    return itemFieldChanges(
      fields.type,
      { before: pick(fields, Object.keys(after)), after },
      this.nameOf,
    );
  }

  /** 지울 항목의 칸 전체와, 함께 지워지는 하위 항목 */
  removed(id: string): FieldChange[] {
    const fields = this.fieldsOf(id);
    const shown = Object.keys(ITEM_FIELDS[String(fields.type)] ?? {});
    return [
      ...itemFieldChanges(
        fields.type,
        { before: pick(fields, shown), after: {} },
        this.nameOf,
      ),
      ...this.removedItems(visibleDependents(this.doc, new Set([id]))),
    ];
  }

  /** 지울 항목마다 한 줄: 종류와 이름 */
  removedItems(ids: Iterable<string>): FieldChange[] {
    return [...ids].flatMap((id) => {
      const fields = this.fieldsOf(id);
      const label = DEPENDENT_LABEL[String(fields.type)];
      return label === undefined
        ? []
        : [removedText(label, this.describe(id, fields))];
    });
  }

  section(op: UpdateSectionOp): FieldChange[] {
    const id =
      op.sectionId ??
      selectPrdSections(this.doc).find(({ key }) => key === op.sectionKey)?.id;
    const before = id === undefined ? [] : this.sectionBlocks(id);
    const written = textBlocks(op.text);
    const after =
      op.mode === SectionMode.Replace ? written : [...before, ...written];
    if (id !== undefined) {
      this.writtenSections.set(id, after);
    }
    return [{ before: readablePrdBody(before), after: readablePrdBody(after) }];
  }

  fieldsOf(id: string): ItemFields {
    return {
      ...snapshotYdocItemFields(this.doc, id),
      ...this.writtenFields.get(id),
    };
  }

  private sectionBlocks(id: string): readonly PrdNode[] {
    const written = this.writtenSections.get(id);
    const body = written ? undefined : prdSectionBody(this.doc, id);
    return written ?? (body ? prdBodyJson(body) : []);
  }

  /** 이름. 선은 어디서 어디로 가는지도 적는다 */
  private describe(id: string, { from, to }: ItemFields): string {
    if (typeof from !== 'string' || typeof to !== 'string') {
      return this.nameOf(id);
    }
    const ends = `${this.nameOf(from)}${REF_ARROW}${this.nameOf(to)}`;
    const { title } = this.fieldsOf(id);
    return typeof title === 'string' && title !== ''
      ? `${title} (${ends})`
      : ends;
  }
}
