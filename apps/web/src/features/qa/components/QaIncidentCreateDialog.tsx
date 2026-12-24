import {
  type CreateQaIncidentInput,
  QA_INCIDENT_TITLE_MAX,
  QA_INCIDENT_TYPE_LABEL,
  QaIncidentType,
} from '@polaris/schema';
import { useNavigate } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import { useCreateQaIncident } from '@/features/qa/hooks/use-qa-incidents';
import { QA_INCIDENT_TYPE_HELP } from '@/features/qa/lib/incident-labels';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, Input } from '@/ui';

const FORM_ID = 'qa-incident-create';
const TITLE_MISSING = '장애명을 입력해 주세요.';
const CREATE_FAILED = '장애 리포트를 만들지 못했습니다.';

export interface QaIncidentCreateDialogProps {
  ws: string;
  projectKey: string;
  projectId: string;
  onClose: () => void;
}

/** 입력 확인과 만들기, 성공하면 새 문서로 이동 */
function useIncidentSubmit(
  { ws, projectKey, projectId }: QaIncidentCreateDialogProps,
  input: CreateQaIncidentInput,
) {
  const [message, setMessage] = useState<string>();
  const navigate = useNavigate();
  const create = useCreateQaIncident(ws, projectKey, projectId);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (create.isPending) {
      return;
    }
    if (input.title.trim() === '') {
      setMessage(TITLE_MISSING);
      return;
    }
    setMessage(undefined);
    create.mutate(input, {
      onSuccess: (item) =>
        void navigate({
          to: '/w/$ws/p/$projectKey/qa/incidents/$incidentKey',
          params: { ws, projectKey, incidentKey: item.key },
        }),
      onError: (error) => setMessage(errorMessage(error, CREATE_FAILED)),
    });
  };
  return { submit, message, pending: create.isPending };
}

function TypeField({
  value,
  onChange,
}: {
  value: QaIncidentType;
  onChange: (type: QaIncidentType) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">타입</span>
      <QaBugSegment
        label="타입"
        value={value}
        options={QaIncidentType.options.map((type) => ({
          value: type,
          label: QA_INCIDENT_TYPE_LABEL[type],
        }))}
        onChange={onChange}
      />
      <p className="text-caption text-text-secondary">
        {QA_INCIDENT_TYPE_HELP[value]}
      </p>
    </div>
  );
}

/** 타입과 장애명을 받아 템플릿 문서를 만드는 모달 */
export function QaIncidentCreateDialog(props: QaIncidentCreateDialogProps) {
  const [type, setType] = useState<QaIncidentType>(QaIncidentType.enum.report);
  const [title, setTitle] = useState('');
  const { submit, message, pending } = useIncidentSubmit(props, {
    type,
    title,
  });
  return (
    <Dialog
      open
      onClose={props.onClose}
      title="새 장애 리포트"
      footer={
        <>
          <Button variant="secondary" onClick={props.onClose}>
            취소
          </Button>
          <Button type="submit" form={FORM_ID} disabled={pending}>
            만들기
          </Button>
        </>
      }
    >
      <form id={FORM_ID} className="flex flex-col gap-4" onSubmit={submit}>
        <TypeField value={type} onChange={setType} />
        <Input
          label="장애명"
          placeholder="예: 결제 승인 지연"
          maxLength={QA_INCIDENT_TITLE_MAX}
          value={title}
          error={message}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
      </form>
    </Dialog>
  );
}
