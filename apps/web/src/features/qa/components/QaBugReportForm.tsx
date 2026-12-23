import {
  AnchorKind,
  QaBugEnvironment,
  QaBugKind,
  QaBugOwnerPart,
  QaBugSeverity,
} from '@polaris/schema';
import { type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { QaBugAttachField } from '@/features/qa/components/QaBugAttachField';
import { QaBugKindFields } from '@/features/qa/components/QaBugKindFields';
import { QaBugLinkField } from '@/features/qa/components/QaBugLinkField';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import { useQaTargetSearch } from '@/features/qa/hooks/use-qa-target-search';
import { switchBugKind, type QaBugForm } from '@/features/qa/lib/bug-form';
import {
  QA_BUG_ENV_LABEL,
  QA_BUG_KIND_LABEL,
  QA_BUG_PART_LABEL,
  QA_BUG_SEVERITY_LABEL,
} from '@/features/qa/lib/bug-labels';
import { Input, Select } from '@/ui';

const ENTER = 'Enter';

export const QA_BUG_FORM_ID = 'qa-bug-report';

function composingEnter(event: KeyboardEvent<HTMLFormElement>): boolean {
  return event.key === ENTER && event.nativeEvent.isComposing;
}

function areaOptions(
  featureArea: string,
  items: readonly { label: string; deleted: boolean }[] | undefined,
) {
  return [
    ...new Set(
      [
        featureArea,
        ...(items ?? [])
          .filter((item) => !item.deleted)
          .map((item) => item.label),
      ].filter((item) => item !== ''),
    ),
  ].map((label) => ({ value: label, label }));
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
        areas={areaOptions(form.featureArea, areas.data?.items)}
        onChange={onChange}
        onKind={onKind}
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
  onChange,
  onKind,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  form: QaBugForm;
  message: string | undefined;
  areas: { value: string; label: string }[];
  onChange: (patch: Partial<QaBugForm>) => void;
  onKind: (kind: QaBugForm['kind']) => void;
}) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="text-body-sm font-medium text-text">종류</span>
        <QaBugSegment
          label="종류"
          value={form.kind}
          options={QaBugKind.options.map((kind) => ({
            value: kind,
            label: QA_BUG_KIND_LABEL[kind],
          }))}
          onChange={onKind}
          className="w-62"
        />
      </div>
      <Input
        label="제목"
        value={form.title}
        onChange={(event) => onChange({ title: event.currentTarget.value })}
      />
      <CommonSelects form={form} change={onChange} areas={areas} />
      <QaBugKindFields form={form} change={onChange} />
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

function CommonSelects({
  form,
  change,
  areas,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
  areas: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Select
        label="기능 영역"
        className="w-fit"
        value={form.featureArea}
        placeholder="선택"
        options={areas}
        onChange={(featureArea) => change({ featureArea })}
      />
      <Select
        label="심각도"
        className="w-fit"
        value={form.severity}
        placeholder="선택"
        options={QaBugSeverity.options.map((value) => ({
          value,
          label: QA_BUG_SEVERITY_LABEL[value],
        }))}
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
