import type { EmailInvite, InviteLink } from '@polaris/schema';
import { Link2 } from 'lucide-react';
import { Button, EmptyRow, SettingsTable, type TableColumn } from '@/ui';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import { expiryLabel } from '@/features/workspace-settings/lib/format';
import { useInvites } from '@/features/workspace-settings/api/queries';
import { RoleBadge } from '@/features/workspace-settings/components/RoleBadge';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

const EMAIL_COLUMNS: TableColumn[] = [
  { label: '이메일' },
  { label: '역할' },
  { label: '보낸 사람' },
  { label: '만료' },
  { label: '' },
];
const LINK_COLUMNS: TableColumn[] = [
  { label: '역할' },
  { label: '사용' },
  { label: '만료' },
  { label: '' },
];

export interface InvitesViewProps {
  emails: EmailInvite[];
  links: InviteLink[];
  now: Date;
  busy?: boolean;
  onResend: (id: string) => void;
  onRevoke: (id: string) => void;
  onCopy: (url: string) => void;
  onCreateLink: () => void;
}

function usage(link: InviteLink): string {
  return link.maxUses === null
    ? `${link.useCount}`
    : `${link.useCount} / ${link.maxUses}`;
}

interface EmailTableProps {
  emails: EmailInvite[];
  now: Date;
  busy?: boolean;
  onResend: (id: string) => void;
  onRevoke: (id: string) => void;
}

function EmailInvitesTable({
  emails,
  now,
  busy,
  onResend,
  onRevoke,
}: EmailTableProps) {
  return (
    <SettingsTable label="대기 중인 이메일 초대" columns={EMAIL_COLUMNS}>
      {emails.length === 0 && (
        <EmptyRow span={EMAIL_COLUMNS.length}>
          대기 중인 초대가 없습니다.
        </EmptyRow>
      )}
      {emails.map((invite) => (
        <tr key={invite.id}>
          <td className="font-medium text-text">{invite.email}</td>
          <td>
            <RoleBadge role={invite.role} />
          </td>
          <td className="text-text-secondary">{invite.invitedBy}</td>
          <td className="text-text-secondary">
            {expiryLabel(invite.expiresAt, now)}
          </td>
          <td className="text-right">
            <RowButton disabled={busy} onClick={() => onResend(invite.id)}>
              다시 보내기
            </RowButton>
            <RowButton disabled={busy} onClick={() => onRevoke(invite.id)}>
              취소
            </RowButton>
          </td>
        </tr>
      ))}
    </SettingsTable>
  );
}

interface LinkTableProps {
  links: InviteLink[];
  now: Date;
  busy?: boolean;
  onRevoke: (id: string) => void;
  onCopy: (url: string) => void;
}

function InviteLinksTable({
  links,
  now,
  busy,
  onRevoke,
  onCopy,
}: LinkTableProps) {
  return (
    <SettingsTable label="초대 링크" columns={LINK_COLUMNS}>
      {links.length === 0 && (
        <EmptyRow span={LINK_COLUMNS.length}>
          켜진 초대 링크가 없습니다.
        </EmptyRow>
      )}
      {links.map((link) => (
        <tr key={link.id}>
          <td>
            <RoleBadge role={link.role} />
          </td>
          <td className="text-text-secondary">{usage(link)}</td>
          <td className="text-text-secondary">
            {expiryLabel(link.expiresAt, now)}
          </td>
          <td className="text-right">
            <CopyButton url={link.url} onCopy={onCopy} />
            <RowButton disabled={busy} onClick={() => onRevoke(link.id)}>
              끄기
            </RowButton>
          </td>
        </tr>
      ))}
    </SettingsTable>
  );
}

/** 복사는 다시 꺼낼 수 있는 링크만(암호문이 없는 옛 링크는 url이 null) */
function CopyButton({
  url,
  onCopy,
}: {
  url: string | null;
  onCopy: (url: string) => void;
}) {
  if (url === null) {
    return null;
  }
  return <RowButton onClick={() => onCopy(url)}>복사</RowButton>;
}

function RowButton(props: {
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return <Button variant="ghost" size="sm" {...props} />;
}

/** F05 팀 설정 > 초대: 대기 중인 이메일 초대 · 초대 링크 */
export function InvitesView({
  emails,
  links,
  now,
  busy,
  onResend,
  onRevoke,
  onCopy,
  onCreateLink,
}: InvitesViewProps) {
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-text">
          대기 중인 이메일 초대
        </h2>
        <EmailInvitesTable
          emails={emails}
          now={now}
          busy={busy}
          onResend={onResend}
          onRevoke={onRevoke}
        />
      </section>
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-h3 font-semibold text-text">초대 링크</h2>
          <Button
            variant="secondary"
            leadingIcon={<Link2 aria-hidden />}
            onClick={onCreateLink}
          >
            초대 링크 만들기
          </Button>
        </div>
        <InviteLinksTable
          links={links}
          now={now}
          busy={busy}
          onRevoke={onRevoke}
          onCopy={onCopy}
        />
      </section>
    </div>
  );
}

export interface InvitesSectionProps {
  ws: string;
  onCreateLink: () => void;
}

export function InvitesSection({ ws, onCreateLink }: InvitesSectionProps) {
  const invites = useInvites(ws);
  const invalidate = useInvalidate();
  const action = useAction(() => invalidate(wsKeys.invites(ws)));
  return (
    <div className="flex flex-col gap-3">
      {action.message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {action.message}
        </p>
      )}
      <InvitesView
        emails={invites.data?.emails ?? []}
        links={invites.data?.links ?? []}
        now={new Date()}
        busy={action.busy}
        onResend={(id) =>
          void action.run(() => workspaceApi.resendInvite(ws, id))
        }
        onRevoke={(id) =>
          void action.run(() => workspaceApi.revokeInvite(ws, id))
        }
        onCopy={(url) => void navigator.clipboard.writeText(url)}
        onCreateLink={onCreateLink}
      />
    </div>
  );
}
