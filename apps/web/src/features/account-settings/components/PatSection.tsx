import {
  AgentGrantType,
  type CreateAgentGrantInput,
  type CreatedAgentGrant,
  type Project,
  type WorkspaceSummary,
} from '@polaris/schema';
import { useState } from 'react';
import { accountApi } from '@/features/account-settings/api/api';
import {
  useMyAgentGrants,
  useMyWorkspaces,
  useWorkspaceProjects,
} from '@/features/account-settings/api/queries';
import { CreatePatDialog } from '@/features/account-settings/components/CreatePatDialog';
import { PatIssuedDialog } from '@/features/account-settings/components/PatIssuedDialog';
import { PatView } from '@/features/account-settings/components/PatView';
import { meKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

function PatModals(props: {
  createOpen: boolean;
  workspaces: WorkspaceSummary[];
  projects: Project[];
  selectedWs: string;
  onWsChange: (ws: string) => void;
  busy: boolean;
  message?: string | null;
  issued: CreatedAgentGrant | null;
  onCloseCreate: () => void;
  onSubmitCreate: (ws: string, input: CreateAgentGrantInput) => void;
  onCloseIssued: () => void;
}) {
  return (
    <>
      <CreatePatDialog
        open={props.createOpen}
        workspaces={props.workspaces}
        projects={props.projects}
        selectedWs={props.selectedWs}
        onWsChange={props.onWsChange}
        busy={props.busy}
        errorMessage={props.createOpen ? (props.message ?? null) : null}
        onClose={props.onCloseCreate}
        onSubmit={props.onSubmitCreate}
      />
      {props.issued && (
        <PatIssuedDialog
          open
          tokenName={props.issued.grant.name}
          token={props.issued.token}
          onClose={props.onCloseIssued}
        />
      )}
    </>
  );
}

const EMPTY_LIST: never[] = [];

function resolveEffectiveWs(
  selectedWs: string,
  items: readonly WorkspaceSummary[],
): string {
  if (selectedWs.length > 0) {
    return selectedWs;
  }
  return items[0]?.slug ?? '';
}

function usePatSectionState() {
  const grants = useMyAgentGrants();
  const workspaces = useMyWorkspaces();
  const invalidate = useInvalidate();
  const action = useAction(() => invalidate(meKeys.agentGrants));
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedWs, setSelectedWs] = useState('');
  const [issued, setIssued] = useState<CreatedAgentGrant | null>(null);
  const wsItems = workspaces.data?.items ?? EMPTY_LIST;
  const effectiveWs = resolveEffectiveWs(selectedWs, wsItems);
  const projects = useWorkspaceProjects(createOpen ? effectiveWs : null);
  const patGrants = (grants.data?.items ?? EMPTY_LIST).filter(
    (g) => g.grantType === AgentGrantType.enum.pat,
  );
  const create = (ws: string, input: CreateAgentGrantInput) => {
    void action.run(async () => {
      const result = await accountApi.createPat(ws, input);
      setCreateOpen(false);
      setIssued(result);
    });
  };
  return {
    loaded: grants.data !== undefined,
    patGrants,
    wsItems,
    effectiveWs,
    projects: projects.data?.items ?? EMPTY_LIST,
    action,
    createOpen,
    setCreateOpen,
    setSelectedWs,
    issued,
    setIssued,
    create,
  };
}

/** 고급 (PAT) 탭: 개인 토큰 목록 · 발급 모달(H02) · 발급 완료 모달(H03) */
export function PatSection() {
  const s = usePatSectionState();
  if (!s.loaded) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2">
      <PatView
        grants={s.patGrants}
        now={new Date()}
        busy={s.action.busy}
        onCreateClick={() => s.setCreateOpen(true)}
        onRevoke={(id) =>
          void s.action.run(() => accountApi.revokeAgentGrant(id))
        }
      />
      {s.action.message && !s.createOpen && (
        <p role="alert" className="text-body-sm text-text-danger">
          {s.action.message}
        </p>
      )}
      <PatModals
        createOpen={s.createOpen}
        workspaces={s.wsItems}
        projects={s.projects}
        selectedWs={s.effectiveWs}
        onWsChange={s.setSelectedWs}
        busy={s.action.busy}
        message={s.action.message}
        issued={s.issued}
        onCloseCreate={() => s.setCreateOpen(false)}
        onSubmitCreate={s.create}
        onCloseIssued={() => s.setIssued(null)}
      />
    </div>
  );
}
