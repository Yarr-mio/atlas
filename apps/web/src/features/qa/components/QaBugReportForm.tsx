import {
  AnchorKind,
  QaBugEnvironment,
  QaBugKind,
  QaBugOwnerPart,
  QaBugSeverity,
} from '@polaris/schema';
import { type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { QaBugAreaField } from '@/features/qa/components/QaBugAreaField';
import { QaBugAttachField } from '@/features/qa/components/QaBugAttachField';
import { QaBugKindFields } from '@/features/qa/components/QaBugKindFields';
import { QaBugLinkField } from '@/features/qa/components/QaBugLinkField';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import { QaBugUrgentField } from '@/features/qa/components/QaBugUrgentField';
import { useQaTargetSearch } from '@/features/qa/hooks/use-qa-target-search';
import {
  bugSeverity,
  switchBugKind,
  type QaBugForm,
} from '@/features/qa/lib/bug-form';
import {
  QA_BUG_ENV_LABEL,
  QA_BUG_KIND_LABEL,
  QA_BUG_PART_LABEL,
  QA_BUG_SEVERITY_LABEL,
} from '@/features/qa/lib/bug-labels';
import { Input, Select } from '@/ui';

const ENTER = 'Enter';
/** 작성할 수 있는 종류, 장애는 장애 리포트 메뉴에서 작성 */
const WRITABLE_KINDS = [QaBugKind.enum.bug, QaBugKind.enum.improvement];

export const QA_BUG_FORM_ID = 'qa-bug-report';

function composingEnter(event: KeyboardEvent<HTMLFormElement>): boolean {
  return event.key === ENTER && event.nativeEvent.isComposing;
}

function areaNames(
  items: readonly { label: string; deleted: boolean }[] | undefined,
): string[] {
  return (items ?? [])
    .filter((item) => !item.deleted && item.label !== '')
    .map((item) => item.label);
}

export interface QaBugReportFormProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  open: boolean;
  form: QaBugForm;
  message: string | undefined;
  composingRef: RefObject<boolean>;
  onChange: (patch: Partial<QaBugForm>) => void;
  onKind: (kind: QaBugForm['kind']) => void;
  onSubmit: () => void;
  /** 올린 리포트의 본문 보완, 종류와 담당 개발자가 기록할 조치 제외 */
  supplement?: boolean;
}

/** 작성 모달 본문 칸 */
export function QaBugReportForm({
  ws,
  projectKey,
  projectId,
  open,
  form,
  message,
  composingRef,
  onChange,
  onKind,
  onSubmit,
  supplement = false,
}: QaBugReportFormProps) {
  const areas = useQaTargetSearch({
    ws,
    projectKey,
    q: '',
    kind: AnchorKind.enum.ia_node,
    enabled: open,
  });
  return (
    <form
      id={QA_BUG_FORM_ID}
      className="flex flex-col gap-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!composingRef.current) {
          onSubmit();
        }
      }}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={() => {
        composingRef.current = false;
      }}
      onKeyDown={(event) => {
        if (
          composingEnter(event) ||
          (event.key === ENTER && composingRef.current)
        ) {
          event.preventDefault();
        }
      }}
    >
      <FormFields
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        form={form}
        message={message}
        areas={areaNames(areas.data?.items)}
        areasReady={!areas.isPending}
        onChange={onChange}
        onKind={onKind}
        supplement={supplement}
      />
    </form>
  );
}

function FormFields({
  ws,
  projectKey,
  projectId,
  form,
  message,
  areas,
  areasReady,
  onChange,
  onKind,
  supplement,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  form: QaBugForm;
  message: string | undefined;
  areas: readonly string[];
  areasReady: boolean;
  onChange: (patch: Partial<QaBugForm>) => void;
  onKind: (kind: QaBugForm['kind']) => void;
  supplement: boolean;
}) {
  return (
    <>
      {!supplement && <KindField value={form.kind} onChange={onKind} />}
      <Input
        label="제목"
        value={form.title}
        onChange={(event) => onChange({ title: event.currentTarget.value })}
      />
      <QaBugUrgentField form={form} change={onChange} />
      <CommonSelects
        form={form}
        change={onChange}
        areas={areas}
        areasReady={areasReady}
      />
      <QaBugKindFields
        form={form}
        change={onChange}
        withActions={!supplement}
      />
      <FormExtras
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        form={form}
        message={message}
        onChange={onChange}
      />
    </>
  );
}

function KindField({
  value,
  onChange,
}: {
  value: QaBugForm['kind'];
  onChange: (kind: QaBugForm['kind']) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">종류</span>
      <QaBugSegment
        label="종류"
        value={value}
        options={WRITABLE_KINDS.map((kind) => ({
          value: kind,
          label: QA_BUG_KIND_LABEL[kind],
        }))}
        onChange={onChange}
        className="w-62"
      />
    </div>
  );
}

function FormExtras({
  ws,
  projectKey,
  projectId,
  form,
  message,
  onChange,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  form: QaBugForm;
  message: string | undefined;
  onChange: (patch: Partial<QaBugForm>) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <QaBugAttachField
          ws={ws}
          projectKey={projectKey}
          value={form.attachments}
          onChange={(attachments) => onChange({ attachments })}
        />
        <QaBugLinkField
          ws={ws}
          projectKey={projectKey}
          projectId={projectId}
          value={form.links}
          onChange={(links) => onChange({ links })}
        />
      </div>
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
    </>
  );
}

/** 개선 제안 전용 Improvement */
function severityOptions(kind: QaBugForm['kind']) {
  return QaBugSeverity.options
    .filter(
      (value) =>
        (value === QaBugSeverity.enum.improvement) ===
        (kind === QaBugKind.enum.improvement),
    )
    .map((value) => ({ value, label: QA_BUG_SEVERITY_LABEL[value] }));
}

function CommonSelects({
  form,
  change,
  areas,
  areasReady,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
  areas: readonly string[];
  areasReady: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <QaBugAreaField
        value={form.featureArea}
        items={areas}
        ready={areasReady}
        onChange={(featureArea) => change({ featureArea })}
      />
      <Select
        label="심각도"
        className="w-fit"
        value={bugSeverity(form)}
        placeholder="선택"
        disabled={form.kind === QaBugKind.enum.improvement}
        options={severityOptions(form.kind)}
        onChange={(severity) => change({ severity })}
      />
      <Select
        label="발생 환경"
        className="w-fit"
        value={form.environment ?? ''}
        placeholder="선택"
        options={QaBugEnvironment.options.map((value) => ({
          value,
          label: QA_BUG_ENV_LABEL[value],
        }))}
        onChange={(environment) => change({ environment })}
      />
      <Select
        label="담당 파트"
        className="w-fit"
        value={form.ownerPart ?? ''}
        placeholder="선택"
        options={QaBugOwnerPart.options.map((value) => ({
          value,
          label: QA_BUG_PART_LABEL[value],
        }))}
        onChange={(ownerPart) => change({ ownerPart })}
      />
    </div>
  );
}

export function nextBugKind(form: QaBugForm, kind: QaBugForm['kind']) {
  return switchBugKind(form, kind);
}
