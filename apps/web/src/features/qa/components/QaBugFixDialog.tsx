import {
  type FixQaBugInput,
  QaBugKind,
  type QaBugDetail,
  type QaBugFixLinkInput,
  qaBugRoundLabel,
} from '@polaris/schema';
import { useState } from 'react';
import { useDevDocTree } from '@/features/dev-docs';
import { QaBugFixLinkAdd } from '@/features/qa/components/QaBugFixLinkAdd';
import { QA_BUG_FIX_LABEL } from '@/features/qa/lib/bug-labels';
import { useMembers } from '@/features/workspace-settings';
import { Button, Dialog, Input, Select, TextArea } from '@/ui';

const SUBMIT = '수정함';
const ROOT_SUBMIT = '근본 조치 기록';

/** 수정함 입력 창, 장애는 근본 조치 기록, 저장하면 2차 테스트 요청 */
export function QaBugFixDialog({
  open,
  pending,
  item,
  ws,
  projectKey,
  onClose,
  onSubmit,
}: {
  open: boolean;
  pending: boolean;
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  onClose: () => void;
  onSubmit: (input: FixQaBugInput) => void;
}) {
  const tree = useDevDocTree(ws, projectKey);
  const form = useFixForm(item);
  const label = item.kind === QaBugKind.enum.incident ? ROOT_SUBMIT : SUBMIT;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`${label} · ${qaBugRoundLabel(item.kind, item.fixRound + 1)}`}
      size="wide"
      footer={
        <FixFooter
          label={label}
          pending={pending}
          ready={form.ready}
          onClose={onClose}
          onSubmit={() => onSubmit(form.toInput())}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <FixFields
          kind={item.kind}
          values={form.values}
          onChange={form.patch}
        />
        <QaBugFixLinkAdd
          branches={tree.data?.branches ?? []}
          links={form.links}
          onLinks={form.setLinks}
        />
        <VerifierField
          ws={ws}
          item={item}
          value={form.verifierId}
          onChange={form.setVerifierId}
        />
      </div>
    </Dialog>
  );
}

interface FixValues {
  cause: string;
  action: string;
  extraAction: string;
  deploy: string;
}

/** 처음 값, 작성 때 적은 근본 조치는 담당 개발자가 확인하도록 채움 */
function firstValues(item: QaBugDetail): FixValues {
  const action = item.fixRound === 0 ? (item.rootAction ?? '') : '';
  return { cause: '', action, extraAction: '', deploy: '' };
}

function useFixForm(item: QaBugDetail) {
  const reporterId = item.createdBy.userId;
  const [values, setValues] = useState(() => firstValues(item));
  const [links, setLinks] = useState<QaBugFixLinkInput[]>([]);
  const [verifierId, setVerifierId] = useState(reporterId);
  const needsCause = item.kind === QaBugKind.enum.bug;
  return {
    values,
    links,
    setLinks,
    verifierId,
    setVerifierId,
    ready:
      values.action.trim() !== '' &&
      (!needsCause || values.cause.trim() !== ''),
    patch: (next: Partial<FixValues>) =>
      setValues((current) => ({ ...current, ...next })),
    toInput: (): FixQaBugInput => ({
      cause: values.cause.trim() || null,
      action: values.action.trim(),
      extraAction: values.extraAction.trim() || null,
      deploy: values.deploy.trim() || null,
      links,
      ...(verifierId === reporterId ? {} : { verifierId }),
    }),
  };
}

/** 2차 테스트 요청 대상, 팀원 전체 선택 가능, 기본은 보고한 사람 */
function VerifierField({
  ws,
  item,
  value,
  onChange,
}: {
  ws: string;
  item: QaBugDetail;
  value: string;
  onChange: (userId: string) => void;
}) {
  const members = useMembers(ws).data?.items ?? [];
  const { createdBy: reporter } = item;
  const options = [
    { value: reporter.userId, label: `${reporter.name} · 보고한 사람` },
    ...members
      .filter(({ userId }) => userId !== reporter.userId)
      .map(({ userId, name }) => ({ value: userId, label: name })),
  ];
  return (
    <Select
      label="2차 테스트 요청 대상"
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}

function FixFooter({
  label,
  pending,
  ready,
  onClose,
  onSubmit,
}: {
  label: string;
  pending: boolean;
  ready: boolean;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <>
      <Button variant="secondary" onClick={onClose}>
        취소
      </Button>
      <Button disabled={pending || !ready} onClick={onSubmit}>
        {label}
      </Button>
    </>
  );
}

function FixFields({
  kind,
  values,
  onChange,
}: {
  kind: QaBugKind;
  values: FixValues;
  onChange: (patch: Partial<FixValues>) => void;
}) {
  const label = QA_BUG_FIX_LABEL[kind];
  return (
    <div className="flex flex-col gap-3">
      {kind !== QaBugKind.enum.improvement && (
        <TextArea
          label={kind === QaBugKind.enum.bug ? '원인' : '원인 (선택)'}
          value={values.cause}
          onChange={(event) => onChange({ cause: event.currentTarget.value })}
        />
      )}
      <TextArea
        label={label.action}
        value={values.action}
        onChange={(event) => onChange({ action: event.currentTarget.value })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label={label.extra}
          value={values.extraAction}
          onChange={(event) =>
            onChange({ extraAction: event.currentTarget.value })
          }
        />
        <Input
          label="배포"
          value={values.deploy}
          onChange={(event) => onChange({ deploy: event.currentTarget.value })}
        />
      </div>
    </div>
  );
}
