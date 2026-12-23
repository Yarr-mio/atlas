import type {
  AgentScope,
  OAuthConsentContext,
  OAuthConsentDecisionInput,
} from '@polaris/schema';
import { useState } from 'react';
import { AGENT_SCOPES } from '@/shared/agent-scopes';
import { Badge, Button, Select } from '@/ui';

export interface OAuthConsentViewProps {
  context: OAuthConsentContext;
  busy?: boolean;
  errorMessage?: string | null;
  onDecision: (input: OAuthConsentDecisionInput) => void;
  onSwitchAccount: () => void;
}

const toggleItem = <T,>(list: readonly T[], item: T): T[] =>
  list.includes(item)
    ? list.filter((entry) => entry !== item)
    : [...list, item];

function ConsentHeader({ client }: Pick<OAuthConsentContext, 'client'>) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-10 items-center justify-center rounded-control bg-accent text-h2 font-semibold text-text-inverse"
      >
        {client.clientName.slice(0, 1).toUpperCase()}
      </span>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h1 className="text-h2 font-semibold text-text">
            {client.clientName}
          </h1>
          <Badge tone={client.verified ? 'success' : 'warning'}>
            {client.verified ? '확인된 앱' : '미확인 앱'}
          </Badge>
        </div>
        <p className="text-caption text-text-secondary">
          Polaris Atlas 계정에 접근하려 합니다.
        </p>
      </div>
    </div>
  );
}

function ConsentAccountRow({
  user,
  busy,
  onSwitchAccount,
}: {
  user: OAuthConsentContext['user'];
  busy?: boolean;
  onSwitchAccount: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface-subtle px-3 py-2">
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-body-sm font-medium text-text">
          {user.name}
        </span>
        <span className="truncate text-caption text-text-tertiary">
          {user.email}
        </span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={onSwitchAccount}
      >
        다른 계정으로
      </Button>
    </div>
  );
}

function ConsentProjects(props: {
  projects: OAuthConsentContext['workspaces'][number]['projects'];
  allProjects: boolean;
  projectIds: string[];
  onToggleAll: (checked: boolean) => void;
  onToggleProject: (id: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-body-sm font-medium text-text">프로젝트 범위</legend>
      <label className="flex items-center gap-2 text-body-sm text-text">
        <input
          type="checkbox"
          checked={props.allProjects}
          onChange={(event) => props.onToggleAll(event.target.checked)}
        />
        모든 프로젝트
      </label>
      {!props.allProjects && (
        <div className="flex flex-col gap-1.5 pl-5">
          {props.projects.map((project) => (
            <label
              key={project.id}
              className="flex items-center gap-2 text-body-sm text-text-secondary"
            >
              <input
                type="checkbox"
                checked={props.projectIds.includes(project.id)}
                onChange={() => props.onToggleProject(project.id)}
              />
              {project.name} ({project.key})
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

function ConsentScopes({
  scopes,
  onToggle,
}: {
  scopes: AgentScope[];
  onToggle: (scope: AgentScope) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-body-sm font-medium text-text">허용할 권한</legend>
      <div className="flex flex-col gap-1.5">
        {AGENT_SCOPES.map((meta) => (
          <label
            key={meta.scope}
            className="flex items-start gap-2 rounded-control border border-border-subtle px-3 py-2 text-body-sm text-text"
          >
            <input
              type="checkbox"
              className="mt-0.5"
              checked={scopes.includes(meta.scope)}
              onChange={() => onToggle(meta.scope)}
            />
            <span className="flex flex-col">
              <span className="font-medium">{meta.label}</span>
              <span className="text-caption text-text-tertiary">
                {meta.description}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ConsentScopeForm(props: {
  context: OAuthConsentContext;
  wsSlug: string;
  allProjects: boolean;
  projectIds: string[];
  scopes: AgentScope[];
  onWsChange: (slug: string) => void;
  onToggleAll: (checked: boolean) => void;
  onToggleProject: (id: string) => void;
  onToggleScope: (scope: AgentScope) => void;
}) {
  if (props.context.workspaces.length === 0) {
    return (
      <p role="alert" className="text-body-sm text-text-danger">
        소속된 팀이 없어 앱을 연결할 수 없습니다.
      </p>
    );
  }
  const selectedWs = props.context.workspaces.find(
    (ws) => ws.slug === props.wsSlug,
  );
  const wsOptions = props.context.workspaces.map((ws) => ({
    value: ws.slug,
    label: ws.name,
  }));
  return (
    <>
      <Select
        label="연결할 팀"
        value={props.wsSlug}
        options={wsOptions}
        onChange={props.onWsChange}
      />
      <ConsentProjects
        projects={selectedWs?.projects ?? []}
        allProjects={props.allProjects}
        projectIds={props.projectIds}
        onToggleAll={props.onToggleAll}
        onToggleProject={props.onToggleProject}
      />
      <ConsentScopes scopes={props.scopes} onToggle={props.onToggleScope} />
    </>
  );
}

/** J03 OAuth 2.1 동의 화면: 앱 정보 · 계정 전환 · 팀/프로젝트 · 6종 권한 · 거부/허용 */
export function OAuthConsentView({
  context,
  busy,
  errorMessage,
  onDecision,
  onSwitchAccount,
}: OAuthConsentViewProps) {
  const [wsSlug, setWsSlug] = useState(context.workspaces[0]?.slug ?? '');
  const [allProjects, setAllProjects] = useState(true);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [scopes, setScopes] = useState<AgentScope[]>(() =>
    context.requestedScopes.length > 0 ? context.requestedScopes : ['read'],
  );
  const canApprove =
    !busy && wsSlug !== '' && scopes.length > 0 && (allProjects || projectIds.length > 0);
  const base = {
    clientId: context.client.clientId,
    redirectUri: context.redirectUri,
    state: context.state,
    codeChallenge: context.codeChallenge,
    resource: context.resource,
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-subtle p-4">
      <section className="flex w-full max-w-110 flex-col gap-5 rounded-card border border-border bg-surface p-7 shadow-card">
        <ConsentHeader client={context.client} />
        <ConsentAccountRow user={context.user} busy={busy} onSwitchAccount={onSwitchAccount} />
        <ConsentScopeForm
          context={context}
          wsSlug={wsSlug}
          allProjects={allProjects}
          projectIds={projectIds}
          scopes={scopes}
          onWsChange={(next) => { setWsSlug(next); setAllProjects(true); setProjectIds([]); }}
          onToggleAll={(checked) => { setAllProjects(checked); if (checked) setProjectIds([]); }}
          onToggleProject={(id) => setProjectIds((prev) => toggleItem(prev, id))}
          onToggleScope={(scope) => setScopes((prev) => toggleItem(prev, scope))}
        />
        {errorMessage && (
          <p role="alert" className="text-body-sm text-text-danger">
            {errorMessage}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" disabled={busy} onClick={() => onDecision({ ...base, decision: 'deny', projectIds: [] })}>
            거부
          </Button>
          <Button
            disabled={!canApprove}
            onClick={() =>
              onDecision({ ...base, decision: 'approve', workspaceSlug: wsSlug, projectIds: allProjects ? [] : projectIds, scopes })
            }
          >
            허용
          </Button>
        </div>
      </section>
    </main>
  );
}
