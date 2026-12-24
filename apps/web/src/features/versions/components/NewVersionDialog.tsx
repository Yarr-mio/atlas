import type { NoticeRecipientsQuery, VersionStatus } from '@polaris/schema';
import { useState } from 'react';
import { LabelField } from '@/features/versions/components/LabelField';
import { NoticeRecipientsLine } from '@/features/versions/components/NoticeRecipientsLine';
import { NoteFields } from '@/features/versions/components/NoteFields';
import { useTagVersion } from '@/features/versions/hooks/use-tag-version';
import {
  initialLabel,
  tagBlocker,
  type TagForm,
  tagFormReady,
} from '@/features/versions/lib/tag-form';
import { versionLabelText } from '@/features/versions/lib/version-display';
import { Badge, Button, Dialog } from '@/ui';

const FIRST_VERSION = '첫 버전';
const TAG_NOTICE: NoticeRecipientsQuery = { event: 'tag' };
const OPTIONAL_NOTE = '첫 버전은 비워도 됩니다';
const DRAFT_APPLIED_LABEL = '에이전트 변경 노트 초안 적용됨';

function NoteSection({
  form,
  optional,
  draftApplied,
  onChange,
}: {
  form: TagForm;
  optional: boolean;
  draftApplied: boolean;
  onChange: (next: TagForm) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h3 className="text-body-sm font-semibold text-text">
          변경 노트
          {optional && (
            <span className="ml-2 font-normal text-text-tertiary">
              {OPTIONAL_NOTE}
            </span>
          )}
        </h3>
        {draftApplied && <Badge tone="info">{DRAFT_APPLIED_LABEL}</Badge>}
      </div>
      <NoteFields
        value={form}
        onChange={(notes) => onChange({ ...form, ...notes })}
      />
    </section>
  );
}

/** 태그를 달 수 없는 까닭(저장 중 · 저장된 내용 없음)과 서버 실패 문구 */
function TagNotices({
  blocker,
  failure,
}: {
  blocker: string | null;
  failure: string | undefined;
}) {
  return (
    <>
      {blocker !== null && (
        <p role="status" className="text-body-sm text-text-secondary">
          {blocker}
        </p>
      )}
      {failure && (
        <p role="alert" className="text-body-sm text-text-danger">
          {failure}
        </p>
      )}
    </>
  );
}

export interface NewVersionDialogProps {
  documentId: string;
  /** 설명 줄의 문서 이름(예: PRD) */
  documentName: string;
  status: VersionStatus;
  /** 아직 서버에 저장되지 않은 편집이 있는지 */
  unsaved: boolean;
  onClose: () => void;
}

/**
 * 새 버전 창(C13-1 · CD-12 ~ CD-15): 번호 + 제안, 변경 노트 두 칸, 알림 받을 사람(CD-25). 연 동안만 그려 열 때마다 입력을 새로 채운다.
 * 저장 지연 안의 편집이 있거나 저장된 내용이 없으면 안내를 보이고 `태그 달기`를 꺼 둔다
 */
function initialTagForm(status: VersionStatus): TagForm {
  return {
    label: initialLabel(status),
    changeSummary: status.draftChangeSummary ?? '',
    changeReason: status.draftChangeReason ?? '',
  };
}

export function NewVersionDialog({
  documentId,
  documentName,
  status,
  unsaved,
  onClose,
}: NewVersionDialogProps) {
  const draftApplied = Boolean(
    status.draftChangeSummary || status.draftChangeReason,
  );
  const [form, setForm] = useState<TagForm>(() => initialTagForm(status));
  const tag = useTagVersion(documentId, onClose);
  const blocker = tagBlocker(status, unsaved);
  const ready = tagFormReady(form, status) && blocker === null && !tag.busy;
  return (
    <Dialog
      open
      onClose={onClose}
      title="새 버전"
      description={`${documentName} · ${versionLabelText(status) ?? FIRST_VERSION}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            disabled={!ready}
            onClick={() =>
              tag.submit({
                label: form.label.trim(),
                changeSummary: form.changeSummary,
                changeReason: form.changeReason,
              })
            }
          >
            태그 달기
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <LabelField
          value={form.label}
          max={status.maxLabel}
          onChange={(label) => setForm({ ...form, label })}
        />
        <NoteSection
          form={form}
          optional={!status.tagged}
          draftApplied={draftApplied}
          onChange={setForm}
        />
        <NoticeRecipientsLine documentId={documentId} query={TAG_NOTICE} />
        <TagNotices blocker={blocker} failure={tag.message} />
      </div>
    </Dialog>
  );
}
