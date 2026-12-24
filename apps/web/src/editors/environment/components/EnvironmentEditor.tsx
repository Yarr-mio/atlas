import { fixedDocDuplicates, selectEnvironment } from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { EnvExampleExport } from '@/editors/environment/components/EnvExampleExport';
import { EnvironmentTable } from '@/editors/environment/components/EnvironmentTable';
import { EnvVarTable } from '@/editors/environment/components/EnvVarTable';
import {
  EnvironmentContext,
  type EnvironmentContextValue,
} from '@/editors/environment/hooks/environment-context';
import { MarkdownEditor, type MarkdownEditorProps } from '@/editors/markdown';
import { SecretWarning, useSecretWarning } from '@/editors/secret-warning';
import { useDocSelector } from '@/shared/collab';
import { focusCell } from '@/shared/draft';
import { Button } from '@/ui';

export interface EnvironmentEditorProps
  extends
    Omit<EnvironmentContextValue, 'view' | 'duplicates'>,
    Pick<MarkdownEditorProps, 'remoteHold' | 'wikilinks' | 'revealAt'> {}

const RUNBOOK = '실행 · 배포 절차';

const selectDuplicates = (doc: Y.Doc) => fixedDocDuplicates(doc, 'environment');

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <h2 className="text-body-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}

function AddButton({ label, onAdd }: { label: string; onAdd: () => void }) {
  return (
    <Button size="sm" variant="secondary" onClick={onAdd}>
      <Plus aria-hidden />
      {label}
    </Button>
  );
}

function EnvironmentSection() {
  const [adding, setAdding] = useState(false);
  return (
    <Section title="환경">
      <EnvironmentTable adding={adding} onAdded={() => setAdding(false)} />
      <div className="flex">
        <AddButton label="환경 추가" onAdd={() => setAdding(true)} />
      </div>
    </Section>
  );
}

function EnvVarSection() {
  const [adding, setAdding] = useState(false);
  return (
    <Section title="환경 변수">
      <EnvVarTable adding={adding} onAdded={() => setAdding(false)} />
      <div className="flex gap-2">
        <AddButton label="변수 추가" onAdd={() => setAdding(true)} />
        <EnvExampleExport />
      </div>
    </Section>
  );
}

/** 환경 · 배포 편집기(D15): 환경 표 · 환경 변수 표(값은 저장하지 않음) · 실행 · 배포 절차 글 */
export function EnvironmentEditor({
  doc,
  undoOrigin,
  repoAliases,
  members,
  focusItemId,
  remoteHold,
  wikilinks,
  revealAt,
}: EnvironmentEditorProps) {
  const view = useDocSelector(doc, selectEnvironment);
  const duplicates = useDocSelector(doc, selectDuplicates);
  const { textWatch, ...warning } = useSecretWarning({
    doc,
    undoOrigin,
    revealCell: focusCell,
  });
  const context = useMemo(
    () => ({
      doc,
      undoOrigin,
      view,
      duplicates,
      repoAliases,
      members,
      focusItemId,
    }),
    [doc, undoOrigin, view, duplicates, repoAliases, members, focusItemId],
  );
  return (
    <EnvironmentContext value={context}>
      <EnvironmentSection />
      <EnvVarSection />
      <Section title={RUNBOOK}>
        <MarkdownEditor
          doc={doc}
          undoOrigin={undoOrigin}
          remoteHold={remoteHold}
          label={RUNBOOK}
          wikilinks={wikilinks}
          revealAt={revealAt}
          extension={textWatch}
        />
      </Section>
      <SecretWarning {...warning} />
    </EnvironmentContext>
  );
}
