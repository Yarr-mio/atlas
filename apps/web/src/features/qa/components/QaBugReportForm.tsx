import { AnchorKind, QaBugKind } from '@polaris/schema';
import type { FormEvent, KeyboardEvent, RefObject } from 'react';
import { QaBugAssigneeField } from '@/features/qa/components/QaBugAssigneeField';
import { QaBugAttachField } from '@/features/qa/components/QaBugAttachField';
import { QaBugCommonSelects } from '@/features/qa/components/QaBugCommonSelects';
import { QaBugKindFields } from '@/features/qa/components/QaBugKindFields';
import { QaBugLinkField } from '@/features/qa/components/QaBugLinkField';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import { QaBugUrgentField } from '@/features/qa/components/QaBugUrgentField';
import { useQaTargetSearch } from '@/features/qa/hooks/use-qa-target-search';
import { switchBugKind, type QaBugForm } from '@/features/qa/lib/bug-form';
import { QA_BUG_KIND_LABEL } from '@/features/qa/lib/bug-labels';
import { Input } from '@/ui';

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
  /** 올린 리포트의 본문 보완, 종류 제외 */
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
      <QaBugCommonSelects
        form={form}
        change={onChange}
        areas={areas}
        areasReady={areasReady}
      >
        {!supplement && (
          <QaBugAssigneeField
            ws={ws}
            projectKey={projectKey}
            projectId={projectId}
            value={form.assigneeId}
            onChange={(assigneeId) => onChange({ assigneeId })}
          />
        )}
      </QaBugCommonSelects>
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

export function nextBugKind(form: QaBugForm, kind: QaBugForm['kind']) {
  return switchBugKind(form, kind);
}
