import { QaBugKind, QaBugRepro } from '@polaris/schema';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import type { QaBugForm } from '@/features/qa/lib/bug-form';
import { QA_BUG_REPRO_LABEL } from '@/features/qa/lib/bug-labels';
import { Input, TextArea } from '@/ui';

export function QaBugKindFields({
  form,
  change,
  withActions = true,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
  /** 장애의 긴급 조치와 근본 조치 칸 */
  withActions?: boolean;
}) {
  if (form.kind === QaBugKind.enum.bug) {
    return <BugFields form={form} change={change} />;
  }
  if (form.kind === QaBugKind.enum.improvement) {
    return <ImprovementFields form={form} change={change} />;
  }
  return (
    <>
      <IncidentFields form={form} change={change} />
      {withActions && <IncidentActions form={form} change={change} />}
    </>
  );
}

function BugFields({
  form,
  change,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Input
          label="기기 정보"
          value={form.deviceInfo}
          onChange={(event) =>
            change({ deviceInfo: event.currentTarget.value })
          }
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-body-sm font-medium text-text">재현 빈도</span>
          <QaBugSegment
            label="재현 빈도"
            value={form.repro}
            options={QaBugRepro.options.map((value) => ({
              value,
              label: QA_BUG_REPRO_LABEL[value],
            }))}
            onChange={(repro) => change({ repro })}
            className="w-62"
          />
        </div>
      </div>
      <TextArea
        label="재현 절차"
        value={form.reproSteps}
        onChange={(event) => change({ reproSteps: event.currentTarget.value })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="기대 결과"
          value={form.expectedResult}
          onChange={(event) =>
            change({ expectedResult: event.currentTarget.value })
          }
        />
        <Input
          label="실제 결과"
          value={form.actualResult}
          onChange={(event) =>
            change({ actualResult: event.currentTarget.value })
          }
        />
      </div>
    </>
  );
}

function ImprovementFields({
  form,
  change,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="기존 UI · 기능"
          value={form.currentUi}
          onChange={(event) => change({ currentUi: event.currentTarget.value })}
        />
        <Input
          label="개선 후 기대 결과"
          value={form.expectedAfter}
          onChange={(event) =>
            change({ expectedAfter: event.currentTarget.value })
          }
        />
      </div>
      <TextArea
        label="개선 원하는 내용"
        value={form.wantedChange}
        onChange={(event) =>
          change({ wantedChange: event.currentTarget.value })
        }
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="요청 사유"
          value={form.requestReason}
          onChange={(event) =>
            change({ requestReason: event.currentTarget.value })
          }
        />
        <Input
          label="기존 유지 시 영향"
          value={form.keepImpact}
          onChange={(event) =>
            change({ keepImpact: event.currentTarget.value })
          }
        />
      </div>
    </>
  );
}

function IncidentFields({
  form,
  change,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
}) {
  return (
    <>
      <TextArea
        label="증상"
        value={form.symptom}
        onChange={(event) => change({ symptom: event.currentTarget.value })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="영향 범위"
          value={form.impactScope}
          onChange={(event) =>
            change({ impactScope: event.currentTarget.value })
          }
        />
        <Input
          label="후속 절차"
          value={form.followUp}
          onChange={(event) => change({ followUp: event.currentTarget.value })}
        />
      </div>
    </>
  );
}

function IncidentActions({
  form,
  change,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Input
        label="긴급 조치"
        value={form.urgentAction}
        onChange={(event) =>
          change({ urgentAction: event.currentTarget.value })
        }
      />
      <Input
        label="근본 조치"
        value={form.rootAction}
        onChange={(event) => change({ rootAction: event.currentTarget.value })}
      />
    </div>
  );
}
