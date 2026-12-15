import {
  type CreatedInviteLink,
  INVITE_LINK_EXPIRY_DAYS,
  type InviteRole,
} from '@polaris/schema';
import { useState } from 'react';
import { Button, Dialog, Input, Select } from '@/ui';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import { RoleSelect } from '@/features/workspace-settings/components/RoleSelect';
import { useAction } from '@/shared/use-action';

type ExpiryDays = (typeof INVITE_LINK_EXPIRY_DAYS)[number];

interface LinkSettings {
  role: InviteRole;
  expiry: ExpiryDays;
  /** 입력 그대로(숫자 문자열). 비우면 제한 없음 */
  maxUses: string;
}

const DEFAULT_EXPIRY: ExpiryDays = 7;
const DEFAULT_SETTINGS: LinkSettings = {
  role: 'member',
  expiry: DEFAULT_EXPIRY,
  maxUses: '10',
};

const EXPIRY_OPTIONS = INVITE_LINK_EXPIRY_DAYS.map((days) => ({
  value: String(days),
  label: `${days}일`,
}));

function toExpiry(value: string): ExpiryDays {
  return (
    INVITE_LINK_EXPIRY_DAYS.find((days) => String(days) === value) ??
    DEFAULT_EXPIRY
  );
}

/** 비우면 횟수 제한 없음 */
function toMaxUses(value: string): number | null {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function ExpirySelect({
  value,
  onChange,
}: {
  value: ExpiryDays;
  onChange: (days: ExpiryDays) => void;
}) {
  return (
    <Select
      label="만료"
      value={String(value)}
      options={EXPIRY_OPTIONS}
      onChange={(days) => onChange(toExpiry(days))}
    />
  );
}

interface MaxUsesInputProps {
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
}

/** 숫자만 받는다. 비우면 제한 없음. 만든 뒤에는 읽기 전용이지만 보통 모양(K04-1) */
function MaxUsesInput({ value, readOnly, onChange }: MaxUsesInputProps) {
  return (
    <Input
      label="최대 사용 횟수"
      inputMode="numeric"
      placeholder="제한 없음"
      value={value}
      readOnly={readOnly}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
    />
  );
}

interface LinkSettingsFieldsProps {
  value: LinkSettings;
  locked: boolean;
  onChange: (patch: Partial<LinkSettings>) => void;
}

/** 역할 · 만료 · 최대 사용 횟수 한 줄 */
function LinkSettingsFields({
  value,
  locked,
  onChange,
}: LinkSettingsFieldsProps) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <RoleSelect
        label="역할"
        value={value.role}
        onChange={(role) => onChange({ role })}
      />
      <ExpirySelect
        value={value.expiry}
        onChange={(expiry) => onChange({ expiry })}
      />
      <MaxUsesInput
        value={value.maxUses}
        readOnly={locked}
        onChange={(maxUses) => onChange({ maxUses })}
      />
    </div>
  );
}

function CreatedLink({ url }: { url: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">링크</span>
      <div className="flex items-center gap-2 rounded-control bg-surface-subtle px-3 py-2">
        <code className="min-w-0 flex-1 truncate text-body-sm text-text">
          {url}
        </code>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void navigator.clipboard.writeText(url)}
        >
          복사
        </Button>
      </div>
    </div>
  );
}

interface FooterProps {
  created: CreatedInviteLink | undefined;
  busy: boolean;
  onCreate: () => void;
  onTurnOff: (id: string) => void;
  onDone: () => void;
}

/** 만들기 전: 만들기 / 만든 뒤: 링크 끄기 · 완료 */
function DialogFooter({
  created,
  busy,
  onCreate,
  onTurnOff,
  onDone,
}: FooterProps) {
  if (!created) {
    return (
      <Button disabled={busy} onClick={onCreate}>
        만들기
      </Button>
    );
  }
  return (
    <>
      <Button
        variant="ghost"
        className="mr-auto"
        disabled={busy}
        onClick={() => onTurnOff(created.link.id)}
      >
        링크 끄기
      </Button>
      <Button onClick={onDone}>완료</Button>
    </>
  );
}

export interface InviteLinkDialogProps {
  ws: string;
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

/** K04 초대 링크 만들기 → K04-1 만든 링크 · 끄기 (뒤에는 F05 목록에서 다시 복사) */
export function InviteLinkDialog({
  ws,
  open,
  onClose,
  onChanged,
}: InviteLinkDialogProps) {
  const [settings, setSettings] = useState<LinkSettings>(DEFAULT_SETTINGS);
  const [created, setCreated] = useState<CreatedInviteLink>();
  const action = useAction(onChanged);

  const close = () => {
    setCreated(undefined);
    onClose();
  };

  const create = () =>
    void action.run(async () => {
      setCreated(
        await workspaceApi.createLink(ws, {
          role: settings.role,
          expiresInDays: settings.expiry,
          maxUses: toMaxUses(settings.maxUses),
        }),
      );
    });

  const turnOff = (id: string) =>
    void action.run(async () => {
      await workspaceApi.revokeInvite(ws, id);
      close();
    });

  return (
    <Dialog
      open={open}
      onClose={close}
      title="초대 링크"
      footer={
        <DialogFooter
          created={created}
          busy={action.busy}
          onCreate={create}
          onTurnOff={turnOff}
          onDone={close}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <LinkSettingsFields
          value={settings}
          locked={created !== undefined}
          onChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        />
        {created && <CreatedLink url={created.url} />}
        {action.message && (
          <p role="alert" className="text-body-sm text-text-danger">
            {action.message}
          </p>
        )}
      </div>
    </Dialog>
  );
}
