import {
  ChangeNoticeEvent,
  type InboxItem,
  InboxKind,
  type InboxTarget,
  InboxTargetType,
  PLANNING_KIND_LABEL,
  versionName,
} from '@polaris/schema';
import { versionNameRo } from '@/features/versions';

export type PlanChangeTarget = Extract<
  InboxTarget,
  { type: typeof InboxTargetType.PlanChange }
>;
export type PlanChangeItem = InboxItem & { target: PlanChangeTarget };

const SEPARATOR = ' · ';
const RESTORED = ' 되돌림';

/** 응답 버튼을 보일 항목(기획 변경). 일정 영향은 대상 모양이 같아도 눌러서 여는 항목이다 */
export function isPlanChange(item: InboxItem): item is PlanChangeItem {
  return (
    item.kind === InboxKind.enum.plan_change &&
    item.target.type === InboxTargetType.PlanChange
  );
}

function itemName({ code, label }: PlanChangeTarget['items'][number]): string {
  return [code ?? '', label].filter((part) => part !== '').join(' ');
}

/** `PRD v1.2.0` · 복원은 `PRD v1.0.3 → v1.0.2로 되돌림`(AC-CD-10) */
function versionPart(target: PlanChangeTarget): string {
  const kind = PLANNING_KIND_LABEL[target.documentKind];
  if (target.event === ChangeNoticeEvent.enum.tag) {
    return `${kind} ${versionName(target.label)}`;
  }
  const from =
    target.fromLabel === null ? '' : `${versionName(target.fromLabel)} → `;
  return `${kind} ${from}${versionNameRo(target.label)}${RESTORED}`;
}

/** 제목(C17): `PRD v1.2.0 · FR-01 공고 저장`. 이어진 항목이 더 있으면 `외 2` */
export function planChangeTitle(target: PlanChangeTarget): string {
  const [first, ...rest] = target.items;
  if (!first) {
    return versionPart(target);
  }
  const more = rest.length > 0 ? ` 외 ${rest.length}` : '';
  return `${versionPart(target)}${SEPARATOR}${itemName(first)}${more}`;
}

/** 이어진 FR · 화면이 둘 이상일 때 모두 적은 줄. 하나면 제목에 있어 null */
export function planChangeItems({ items }: PlanChangeTarget): string | null {
  return items.length > 1 ? items.map(itemName).join(SEPARATOR) : null;
}

/** 알림 안 칩 한 줄(CD-21): 항목과 거기 이어진 엔드포인트 · 테이블 이름 */
export interface PlanChangeContracts {
  readonly itemKey: string;
  /** 항목이 둘 이상일 때만 어느 항목의 것인지 적는다. 하나면 제목에 있어 null */
  readonly source: string | null;
  readonly contracts: PlanChangeTarget['items'][number]['contracts'];
}

/** 엔드포인트 · 테이블이 이어진 항목만 */
export function planChangeContracts({
  items,
}: PlanChangeTarget): PlanChangeContracts[] {
  return items
    .filter(({ contracts }) => contracts.length > 0)
    .map((item) => ({
      itemKey: item.itemKey,
      source: items.length > 1 ? (item.code ?? item.label) : null,
      contracts: item.contracts,
    }));
}

/** 본문 줄: 태그는 변경 노트(무엇 · 이유), 복원은 사유 */
export function planChangeNotes(target: PlanChangeTarget): string[] {
  const { changeSummary, changeReason, restoreReason } = target;
  if (target.event === ChangeNoticeEvent.enum.restore) {
    return restoreReason === null ? [] : [`사유: ${restoreReason}`];
  }
  return [
    ...(changeSummary === null ? [] : [changeSummary]),
    ...(changeReason === null ? [] : [`이유: ${changeReason}`]),
  ];
}
