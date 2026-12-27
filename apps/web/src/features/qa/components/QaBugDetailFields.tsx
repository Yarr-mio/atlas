import { QaBugKind, type QaBugDetail } from '@polaris/schema';
import type { ReactNode } from 'react';
import { QA_BUG_REPRO_LABEL } from '@/features/qa/lib/bug-labels';

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="text-caption text-text-tertiary">{label}</p>
      <p className="whitespace-pre-wrap text-body-sm text-text">{value}</p>
    </div>
  );
}

function Pair({
  left,
  right,
}: {
  left: { label: string; value: string | null };
  right: { label: string; value: string | null };
}) {
  return (
    <div className="grid grid-cols-2 gap-6">
      <Field label={left.label} value={left.value} />
      <Field label={right.label} value={right.value} />
    </div>
  );
}

/** 종류별 본문 칸, 작성 모달과 같은 배치 */
export function QaBugDetailFields({
  item,
  followUpDocs,
}: {
  item: QaBugDetail;
  /** 장애 후속 절차 아래 문서 연결 */
  followUpDocs: ReactNode;
}) {
  if (item.kind === QaBugKind.enum.bug) {
    return (
      <div className="flex flex-col gap-4">
        <Pair
          left={{ label: '기기 정보', value: item.deviceInfo }}
          right={{
            label: '재현 빈도',
            value: item.repro ? QA_BUG_REPRO_LABEL[item.repro] : null,
          }}
        />
        <Field label="재현 절차" value={item.reproSteps} />
        <Pair
          left={{ label: '기대 결과', value: item.expectedResult }}
          right={{ label: '실제 결과', value: item.actualResult }}
        />
      </div>
    );
  }
  if (item.kind === QaBugKind.enum.improvement) {
    return (
      <div className="flex flex-col gap-4">
        <Pair
          left={{ label: '기존 UI · 기능', value: item.currentUi }}
          right={{ label: '개선 후 기대 결과', value: item.expectedAfter }}
        />
        <Field label="개선 원하는 내용" value={item.wantedChange} />
        <Pair
          left={{ label: '요청 사유', value: item.requestReason }}
          right={{ label: '기존 유지 시 영향', value: item.keepImpact }}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Field label="증상" value={item.symptom} />
      <div className="grid grid-cols-2 gap-6">
        <Field label="영향 범위" value={item.impactScope} />
        <div className="col-start-2 flex min-w-0 flex-col gap-1">
          <p className="text-caption text-text-tertiary">후속 절차</p>
          {item.followUp && (
            <p className="whitespace-pre-wrap text-body-sm text-text">
              {item.followUp}
            </p>
          )}
          {followUpDocs}
        </div>
      </div>
    </div>
  );
}
