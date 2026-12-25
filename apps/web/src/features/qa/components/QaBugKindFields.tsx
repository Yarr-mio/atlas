import { QaBugKind, QaBugRepro } from '@polaris/schema';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import type { QaBugForm } from '@/features/qa/lib/bug-form';
import { QA_BUG_REPRO_LABEL } from '@/features/qa/lib/bug-labels';
import { Input, TextArea } from '@/ui';

/** 종류별 입력 칸, 장애는 장애 리포트 메뉴에서 작성 */
export function QaBugKindFields({
  form,
  change,
}: {
  form: QaBugForm;
  change: (patch: Partial<QaBugForm>) => void;
}) {
  if (form.kind === QaBugKind.enum.bug) {
    return <BugFields form={form} change={change} />;
  }
  if (form.kind === QaBugKind.enum.improvement) {
    return <ImprovementFields form={form} change={change} />;
  }
  return null;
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
