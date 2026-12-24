import {
  QaBugIntent,
  QaBugKind,
  QaBugLinkKind,
  QaBugSeverity,
  qaBugUrgentOf,
  type CreateQaBugInput,
  type QaBugLinkInput,
  type QaBugReport,
  type SupplementQaBugInput,
} from '@polaris/schema';

export interface QaBugFormLink {
  key: string;
  label: string;
  input: QaBugLinkInput;
}

export interface QaBugFormAttachment {
  assetId: string;
  fileName: string;
}

export interface QaBugForm {
  kind: QaBugKind;
  title: string;
  featureArea: string;
  severity: QaBugSeverity | '';
  urgent: boolean;
  environment: CreateQaBugInput['environment'] | '';
  ownerPart: CreateQaBugInput['ownerPart'] | '';
  qaCaseId: string | null;
  deviceInfo: string;
  repro: NonNullable<Extract<CreateQaBugInput, { kind: 'bug' }>['repro']> | '';
  reproSteps: string;
  expectedResult: string;
  actualResult: string;
  currentUi: string;
  expectedAfter: string;
  wantedChange: string;
  requestReason: string;
  keepImpact: string;
  symptom: string;
  impactScope: string;
  followUp: string;
  urgentAction: string;
  rootAction: string;
  links: QaBugFormLink[];
  attachments: QaBugFormAttachment[];
}

function text(value: string | null | undefined): string {
  return value ?? '';
}

export function emptyBugForm(
  kind: QaBugKind = QaBugKind.enum.bug,
  qaCaseId: string | null = null,
): QaBugForm {
  return {
    kind,
    title: '',
    featureArea: '',
    severity:
      kind === QaBugKind.enum.improvement ? QaBugSeverity.enum.improvement : '',
    urgent: false,
    environment: '',
    ownerPart: '',
    qaCaseId,
    deviceInfo: '',
    repro: '',
    reproSteps: '',
    expectedResult: '',
    actualResult: '',
    currentUi: '',
    expectedAfter: '',
    wantedChange: '',
    requestReason: '',
    keepImpact: '',
    symptom: '',
    impactScope: '',
    followUp: '',
    urgentAction: '',
    rootAction: '',
    links: [],
    attachments: [],
  };
}

export function formFromReport(report: QaBugReport): QaBugForm {
  return {
    ...emptyBugForm(report.kind, report.qaCaseId),
    title: report.title,
    featureArea: text(report.featureArea),
    severity: report.severity ?? '',
    urgent: report.urgent,
    environment: report.environment ?? '',
    ownerPart: report.ownerPart ?? '',
    deviceInfo: text(report.deviceInfo),
    repro: report.repro ?? '',
    reproSteps: text(report.reproSteps),
    expectedResult: text(report.expectedResult),
    actualResult: text(report.actualResult),
    currentUi: text(report.currentUi),
    expectedAfter: text(report.expectedAfter),
    wantedChange: text(report.wantedChange),
    requestReason: text(report.requestReason),
    keepImpact: text(report.keepImpact),
    symptom: text(report.symptom),
    impactScope: text(report.impactScope),
    followUp: text(report.followUp),
    urgentAction: text(report.urgentAction),
    rootAction: text(report.rootAction),
    links: report.links.map((link) => ({
      key: link.id,
      label: link.label,
      input: linkInputOf(link),
    })),
    attachments: report.attachments.map((item) => ({
      assetId: item.assetId,
      fileName: item.fileName,
    })),
  };
}

function linkInputOf(link: QaBugReport['links'][number]): QaBugLinkInput {
  if (link.kind === QaBugLinkKind.enum.tc) {
    return {
      kind: QaBugLinkKind.enum.tc,
      qaCaseId: link.qaCaseId,
      sheetId: link.sheetId,
      rowId: link.rowId,
    };
  }
  if (link.kind === QaBugLinkKind.enum.planning) {
    return {
      kind: QaBugLinkKind.enum.planning,
      anchor: { documentId: link.documentId, itemKey: link.itemKey },
    };
  }
  if (link.kind === QaBugLinkKind.enum.dev_doc) {
    return { kind: QaBugLinkKind.enum.dev_doc, devDocId: link.devDocId };
  }
  if (link.kind === QaBugLinkKind.enum.branch) {
    return { kind: QaBugLinkKind.enum.branch, devBranchId: link.devBranchId };
  }
  return { kind: QaBugLinkKind.enum.github_pr, url: link.url };
}

/** 종류에 맞는 심각도, 개선 제안은 Improvement 고정, 나머지는 Improvement 제외 */
export function bugSeverity(
  form: Pick<QaBugForm, 'kind' | 'severity'>,
): QaBugSeverity | '' {
  const { improvement } = QaBugSeverity.enum;
  if (form.kind === QaBugKind.enum.improvement) {
    return improvement;
  }
  return form.severity === improvement ? '' : form.severity;
}

export function switchBugKind(form: QaBugForm, kind: QaBugKind): QaBugForm {
  const severity =
    kind === QaBugKind.enum.improvement && form.severity === ''
      ? QaBugSeverity.enum.improvement
      : form.severity;
  return { ...form, kind, severity };
}

function emptyToNull<T extends string>(
  value: T | '' | null | undefined,
): T | null {
  return value === '' || value == null ? null : value;
}

function commonPayload(form: QaBugForm) {
  return {
    title: form.title,
    featureArea: emptyToNull(form.featureArea),
    severity: emptyToNull(bugSeverity(form)),
    urgent: qaBugUrgentOf(form),
    environment: emptyToNull(form.environment),
    ownerPart: emptyToNull(form.ownerPart),
    qaCaseId: form.qaCaseId,
    links: form.links.map((item) => item.input),
    attachments: form.attachments,
  };
}

/** 현재 종류 칸만 보냄 */
export function bugWriteInput(
  form: QaBugForm,
  intent: QaBugIntent,
): CreateQaBugInput {
  const common = { intent, ...commonPayload(form) };
  if (form.kind === QaBugKind.enum.bug) {
    return {
      kind: QaBugKind.enum.bug,
      ...common,
      deviceInfo: form.deviceInfo,
      repro: emptyToNull(form.repro),
      reproSteps: form.reproSteps,
      expectedResult: form.expectedResult,
      actualResult: form.actualResult,
    };
  }
  if (form.kind === QaBugKind.enum.improvement) {
    return {
      kind: QaBugKind.enum.improvement,
      ...common,
      currentUi: form.currentUi,
      expectedAfter: form.expectedAfter,
      wantedChange: form.wantedChange,
      requestReason: form.requestReason,
      keepImpact: form.keepImpact,
    };
  }
  return {
    kind: QaBugKind.enum.incident,
    ...common,
    symptom: form.symptom,
    impactScope: form.impactScope,
    followUp: form.followUp,
    urgentAction: form.urgentAction,
    rootAction: form.rootAction,
  };
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/** 보완 저장 값, 바꾸지 않은 연결과 첨부는 빼서 저장된 값 유지 */
export function bugSupplementInput(
  form: QaBugForm,
  initial: QaBugForm,
): SupplementQaBugInput {
  const { links, attachments, ...input } = bugWriteInput(
    form,
    QaBugIntent.enum.submit,
  );
  return {
    ...input,
    ...(sameValue(form.links, initial.links) ? {} : { links }),
    ...(sameValue(form.attachments, initial.attachments)
      ? {}
      : { attachments }),
  };
}

export function draftReady(form: QaBugForm): boolean {
  return form.title.trim() !== '';
}

export function submitReady(form: QaBugForm): boolean {
  return (
    form.title.trim() !== '' &&
    form.featureArea.trim() !== '' &&
    bugSeverity(form) !== ''
  );
}
