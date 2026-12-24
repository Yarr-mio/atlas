import {
  QaBugIntent,
  QaBugKind,
  QaBugLinkKind,
  QaBugSeverity,
  type CreateQaBugInput,
  type QaBugLinkInput,
  type QaBugReport,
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
    severity: emptyToNull(form.severity),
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

export function draftReady(form: QaBugForm): boolean {
  return form.title.trim() !== '';
}

export function submitReady(form: QaBugForm): boolean {
  return (
    form.title.trim() !== '' &&
    form.featureArea.trim() !== '' &&
    form.severity !== ''
  );
}
