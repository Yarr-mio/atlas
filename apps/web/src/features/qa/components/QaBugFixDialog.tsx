import type { FixQaBugInput, QaBugFixLinkInput } from '@polaris/schema';
import { useState } from 'react';
import { useDevDocTree } from '@/features/dev-docs';
import { QaBugFixLinkAdd } from '@/features/qa/components/QaBugFixLinkAdd';
import { Button, Dialog, Input, TextArea } from '@/ui';

export function QaBugFixDialog({
  open,
  pending,
  round,
  ws,
  projectKey,
  onClose,
  onSubmit,
}: {
  open: boolean;
  pending: boolean;
  round: number;
  ws: string;
  projectKey: string;
  onClose: () => void;
  onSubmit: (input: FixQaBugInput) => void;
}) {
  const tree = useDevDocTree(ws, projectKey);
  const form = useFixForm();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`수정함 · ${round}차 해결`}
      size="wide"
      footer={
        <FixFooter
          pending={pending}
          ready={form.cause.trim() !== '' && form.action.trim() !== ''}
          onClose={onClose}
          onSubmit={() => onSubmit(form.toInput())}
        />
      }
    >
      <FixFields values={form.values} onChange={form.patch} />
      <QaBugFixLinkAdd
        branches={tree.data?.branches ?? []}
        links={form.links}
        onLinks={form.setLinks}
      />
    </Dialog>
  );
}

function useFixForm() {
  const [cause, setCause] = useState('');
  const [action, setAction] = useState('');
  const [extraAction, setExtraAction] = useState('');
  const [deploy, setDeploy] = useState('');
  const [links, setLinks] = useState<QaBugFixLinkInput[]>([]);
  return {
    cause,
    action,
    links,
    setLinks,
    values: { cause, action, extraAction, deploy },
    patch: (
      next: Partial<{
        cause: string;
        action: string;
        extraAction: string;
        deploy: string;
      }>,
    ) => {
      if (next.cause !== undefined) setCause(next.cause);
      if (next.action !== undefined) setAction(next.action);
      if (next.extraAction !== undefined) setExtraAction(next.extraAction);
      if (next.deploy !== undefined) setDeploy(next.deploy);
    },
    toInput: (): FixQaBugInput => ({
      cause: cause.trim(),
      action: action.trim(),
      extraAction: extraAction.trim() || null,
      deploy: deploy.trim() || null,
      links,
    }),
  };
}

function FixFooter({
  pending,
  ready,
  onClose,
  onSubmit,
}: {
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
        수정함
      </Button>
    </>
  );
}

function FixFields({
  values,
  onChange,
}: {
  values: {
    cause: string;
    action: string;
    extraAction: string;
    deploy: string;
  };
  onChange: (
    patch: Partial<{
      cause: string;
      action: string;
      extraAction: string;
      deploy: string;
    }>,
  ) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <TextArea
        label="원인"
        value={values.cause}
        onChange={(event) => onChange({ cause: event.currentTarget.value })}
      />
      <TextArea
        label="조치"
        value={values.action}
        onChange={(event) => onChange({ action: event.currentTarget.value })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="추가 조치"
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
