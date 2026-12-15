import type { FlowInfo, FlowView } from '@polaris/doc-model';
import { type FormEvent, useState } from 'react';
import { Button, Dialog, Input } from '@/ui';

const FORM_ID = 'flow-info';
const NAME_REQUIRED = '흐름 이름을 입력하세요';
// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
const DELETE_FLOW_NOTICE =
  '이 흐름 안의 단계와 연결선을 삭제합니다. 연결된 원본 화면은 유지됩니다.';

export interface FlowInfoDialogProps {
  flow: FlowView | null;
  /** 흐름이 하나뿐이면 지울 수 없다(R-6) */
  canDelete: boolean;
  onClose: () => void;
  onSave: (info: FlowInfo) => void;
  onDelete: () => void;
}

function InfoForm({
  flow,
  onSave,
}: {
  flow: FlowView;
  onSave: (info: FlowInfo) => void;
}) {
  const [info, setInfo] = useState<FlowInfo>(flow);
  const [touched, setTouched] = useState(false);
  const field =
    (key: keyof FlowInfo) => (event: { currentTarget: { value: string } }) => {
      const { value } = event.currentTarget;
      setInfo((current) => ({ ...current, [key]: value }));
    };
  const nameMissing = info.title.trim() === '';
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!nameMissing) {
      onSave({ ...info, title: info.title.trim() });
    }
  };
  return (
    <form id={FORM_ID} onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input
        label="흐름 이름"
        aria-required
        autoFocus
        value={info.title}
        onChange={field('title')}
        {...(touched && nameMissing ? { error: NAME_REQUIRED } : {})}
      />
      <Input label="목적" value={info.purpose} onChange={field('purpose')} />
      <Input label="사용자 역할" value={info.role} onChange={field('role')} />
      <Input
        label="시작 조건"
        value={info.startCondition}
        onChange={field('startCondition')}
      />
    </form>
  );
}

function DeleteFlowDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="small"
      title="흐름 삭제"
      description={DELETE_FLOW_NOTICE}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            삭제
          </Button>
        </>
      }
    />
  );
}

/** 흐름 정보(FL-2): 이름(필수) · 목적 · 사용자 역할 · 시작 조건 · `흐름 삭제` */
export function FlowInfoDialog({
  flow,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: FlowInfoDialogProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Dialog
        open={flow !== null && !confirming}
        onClose={onClose}
        title="흐름 정보"
        footer={
          <>
            <Button
              variant="ghost"
              className="mr-auto text-text-danger"
              disabled={!canDelete}
              onClick={() => setConfirming(true)}
            >
              흐름 삭제
            </Button>
            <Button variant="secondary" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" form={FORM_ID}>
              저장
            </Button>
          </>
        }
      >
        {flow && <InfoForm key={flow.id} flow={flow} onSave={onSave} />}
      </Dialog>
      <DeleteFlowDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onDelete();
        }}
      />
    </>
  );
}
