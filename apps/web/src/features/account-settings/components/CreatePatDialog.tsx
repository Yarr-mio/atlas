import {
  AGENT_GRANT_DEFAULT_EXPIRY_DAYS,
  type AgentScope,
  type CreateAgentGrantInput,
  type Project,
  type WorkspaceSummary,
} from '@polaris/schema';
import { useState } from 'react';
import { AGENT_SCOPES } from '@/shared/agent-scopes';
import { Button, Dialog, Input, Select, type SelectOption } from '@/ui';

const EXPIRY_OPTIONS: readonly SelectOption<string>[] = [
  { value: '30', label: '30일' },
  { value: '90', label: '90일 (기본)' },
  { value: '180', label: '180일' },
  { value: '365', label: '365일' },
];

export interface CreatePatDialogProps {
  open: boolean;
  workspaces: WorkspaceSummary[];
  projects: Project[];
  selectedWs: string;
  onWsChange: (ws: string) => void;
  busy?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmit: (ws: string, input: CreateAgentGrantInput) => void;
}

const toggleItem = <T,>(list: readonly T[], item: T): T[] =>
  list.includes(item)
    ? list.filter((entry) => entry !== item)
    : [...list, item];

function ProjectPicker(props: {
  projects: Project[];
  allProjects: boolean;
  projectIds: string[];
  onToggleAll: (checked: boolean) => void;
  onToggleProject: (id: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-body-sm font-medium text-text">
        프로젝트 범위
      </legend>
      <label className="flex items-center gap-2 text-body-sm text-text">
        <input
          type="checkbox"
          checked={props.allProjects}
          onChange={(e) => props.onToggleAll(e.target.checked)}
        />
        모든 프로젝트
      </label>
      {!props.allProjects && (
        <div className="flex flex-col gap-1.5 pl-5">
          {props.projects.map((p) => (
            <label
              key={p.id}
              className="flex items-center gap-2 text-body-sm text-text-secondary"
            >
              <input
                type="checkbox"
                checked={props.projectIds.includes(p.id)}
                onChange={() => props.onToggleProject(p.id)}
              />
              {p.name} ({p.key})
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

function ScopePicker({
  scopes,
  onToggle,
}: {
  scopes: AgentScope[];
  onToggle: (scope: AgentScope) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-body-sm font-medium text-text">권한</legend>
      <div className="grid grid-cols-2 gap-2">
        {AGENT_SCOPES.map((meta) => (
          <label
            key={meta.scope}
            className="flex items-start gap-2 rounded-control border border-border-subtle p-2 text-body-sm text-text"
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

function useCreatePatState(props: CreatePatDialogProps) {
  const [name, setName] = useState('');
  const [allProjects, setAllProjects] = useState(true);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [scopes, setScopes] = useState<AgentScope[]>(['read']);
  const [expiresInDays, setExpiresInDays] = useState(
    String(AGENT_GRANT_DEFAULT_EXPIRY_DAYS),
  );
  const canSubmit =
    !props.busy &&
    name.trim().length > 0 &&
    props.selectedWs.length > 0 &&
    scopes.length > 0 &&
    (allProjects || projectIds.length > 0);
  const submit = () =>
    props.onSubmit(props.selectedWs, {
      name: name.trim(),
      scopes,
      projectIds: allProjects ? [] : projectIds,
      expiresInDays: Number(expiresInDays),
    });
  return {
    name,
    setName,
    allProjects,
    setAllProjects,
    projectIds,
    setProjectIds,
    scopes,
    setScopes,
    expiresInDays,
    setExpiresInDays,
    canSubmit,
    submit,
  };
}

function PatNameField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="pat-name" className="text-body-sm font-medium text-text">
        토큰 이름
      </label>
      <Input
        id="pat-name"
        placeholder="예: 로컬 Claude Code"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function CreatePatFields({
  props,
  state: s,
}: {
  props: CreatePatDialogProps;
  state: ReturnType<typeof useCreatePatState>;
}) {
  const wsOptions = props.workspaces.map((ws) => ({
    value: ws.slug,
    label: ws.name,
  }));
  return (
    <div className="flex flex-col gap-4">
      <PatNameField value={s.name} onChange={s.setName} />
      <Select
        label="팀"
        value={props.selectedWs}
        options={wsOptions}
        onChange={(ws) => {
          props.onWsChange(ws);
          s.setAllProjects(true);
          s.setProjectIds([]);
        }}
      />
      <ProjectPicker
        projects={props.projects}
        allProjects={s.allProjects}
        projectIds={s.projectIds}
        onToggleAll={(c) => {
          s.setAllProjects(c);
          if (c) s.setProjectIds([]);
        }}
        onToggleProject={(id) =>
          s.setProjectIds((prev) => toggleItem(prev, id))
        }
      />
      <ScopePicker
        scopes={s.scopes}
        onToggle={(scope) => s.setScopes((prev) => toggleItem(prev, scope))}
      />
      <Select
        label="만료 기간"
        value={s.expiresInDays}
        options={EXPIRY_OPTIONS}
        onChange={s.setExpiresInDays}
      />
      {props.errorMessage && (
        <p role="alert" className="text-body-sm text-text-danger">
          {props.errorMessage}
        </p>
      )}
    </div>
  );
}

function CreatePatForm(props: CreatePatDialogProps) {
  const s = useCreatePatState(props);
  const footer = (
    <>
      <Button variant="secondary" onClick={props.onClose} disabled={props.busy}>
        취소
      </Button>
      <Button disabled={!s.canSubmit} onClick={s.submit}>
        발급
      </Button>
    </>
  );
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title="토큰 만들기"
      description="개인 토큰은 선택한 팀과 권한 범위 안에서만 동작합니다."
      size="medium"
      footer={footer}
    >
      <CreatePatFields props={props} state={s} />
    </Dialog>
  );
}

/** H02 토큰 만들기 모달 (6종 스코프, QA 쓰기 포함) */
export function CreatePatDialog(props: CreatePatDialogProps) {
  return props.open ? <CreatePatForm {...props} /> : null;
}
