/**
 * 임시 계약: W12-01(#348)의 받은함 종류 `plan_change` · `schedule_impact`와 응답 입력을 같은 모양으로 옮긴 것.
 * #348이 머지되면 이 파일을 지우고 `@polaris/schema`에서 가져온다. 그때까지 목록 응답 검증은 하지 않는다
 */
import {
  type AnchorKind,
  type InboxItem as SchemaInboxItem,
  InboxKind as SchemaInboxKind,
  InboxTargetType as SchemaInboxTargetType,
  INBOX_RESOLVES_ON_OPEN as SCHEMA_RESOLVES_ON_OPEN,
  type PlanningKind,
} from '@polaris/schema';

export const SCHEDULE_IMPACT_NOTE_MAX_LENGTH = 1000;

export type ChangeNoticeEvent = 'tag' | 'restore';
export const ChangeNoticeEvent = {
  enum: { tag: 'tag', restore: 'restore' },
} as const;

export interface RespondChangeNoticeInput {
  acknowledged: true;
  applied?: boolean;
  scheduleImpactNote?: string;
}

export type InboxKind = SchemaInboxKind | 'plan_change' | 'schedule_impact';
export const InboxKind = {
  enum: {
    ...SchemaInboxKind.enum,
    plan_change: 'plan_change',
    schedule_impact: 'schedule_impact',
  },
} as const;

export const INBOX_RESOLVES_ON_OPEN: Readonly<Record<InboxKind, boolean>> = {
  ...SCHEMA_RESOLVES_ON_OPEN,
  plan_change: false,
  schedule_impact: true,
};

export const InboxTargetType = {
  ...SchemaInboxTargetType,
  PlanChange: 'plan_change',
} as const;

export interface PlanChangeInboxTarget {
  type: typeof InboxTargetType.PlanChange;
  projectKey: string;
  documentId: string;
  documentKind: PlanningKind;
  event: ChangeNoticeEvent;
  fromLabel: string | null;
  label: string;
  versionId: string;
  changeSummary: string | null;
  changeReason: string | null;
  restoreReason: string | null;
  approved: boolean;
  items: {
    itemKey: string;
    code: string | null;
    label: string;
    kind: AnchorKind;
  }[];
  response: {
    acknowledgedAt: string | null;
    appliedAt: string | null;
    scheduleImpactNote: string | null;
  };
}

export type InboxTarget = SchemaInboxItem['target'] | PlanChangeInboxTarget;

export type InboxItem = Omit<SchemaInboxItem, 'kind' | 'target'> & {
  kind: InboxKind;
  target: InboxTarget;
};

export interface InboxList {
  items: InboxItem[];
  nextCursor: string | null;
}
export const InboxList = { parse: (value: unknown) => value as InboxList };
