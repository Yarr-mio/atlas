import {
  QaBugEnvironment,
  QaBugKind,
  QaBugOwnerPart,
  QaBugSeverity,
} from '@polaris/schema';
import type { ReactNode } from 'react';
import { QaBugAreaField } from '@/features/qa/components/QaBugAreaField';
import { bugSeverity, type QaBugForm } from '@/features/qa/lib/bug-form';
import {
  QA_BUG_ENV_LABEL,
  QA_BUG_PART_LABEL,
  QA_BUG_SEVERITY_LABEL,
} from '@/features/qa/lib/bug-labels';
import { Select } from '@/ui';

/** 개선 제안 전용 Improvement */
function severityOptions(kind: QaBugForm['kind']) {
  return QaBugSeverity.options
    .filter(
      (value) =>
        (value === QaBugSeverity.enum.improvement) ===
        (kind === QaBugKind.enum.improvement),
    )
    .map((value) => ({ value, label: QA_BUG_SEVERITY_LABEL[value] }));
}

/** 종류와 상관없이 같은 고르기 칸 */
export function QaBugCommonSelects({
  form,
  change,
  areas,
  areasReady,
  children,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
  areas: readonly string[];
  areasReady: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <QaBugAreaField
        value={form.featureArea}
        items={areas}
        ready={areasReady}
        onChange={(featureArea) => change({ featureArea })}
      />
      <Select
        label="심각도"
        className="w-fit"
        value={bugSeverity(form)}
        placeholder="선택"
        disabled={form.kind === QaBugKind.enum.improvement}
        options={severityOptions(form.kind)}
        onChange={(severity) => change({ severity })}
      />
      <Select
        label="발생 환경"
        className="w-fit"
        value={form.environment ?? ''}
        placeholder="선택"
        options={QaBugEnvironment.options.map((value) => ({
          value,
          label: QA_BUG_ENV_LABEL[value],
        }))}
        onChange={(environment) => change({ environment })}
      />
      <Select
        label="담당 파트"
        className="w-fit"
        value={form.ownerPart ?? ''}
        placeholder="선택"
        options={QaBugOwnerPart.options.map((value) => ({
          value,
          label: QA_BUG_PART_LABEL[value],
        }))}
        onChange={(ownerPart) => change({ ownerPart })}
      />
      {children}
    </div>
  );
}
