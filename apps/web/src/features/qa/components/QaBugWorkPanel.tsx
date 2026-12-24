import {
  QaBugEnvironment,
  QaBugKind,
  QaBugReverifyResult,
  qaBugRoundLabel,
  type QaBugDetail,
} from '@polaris/schema';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { QaBugUrgentAction } from '@/features/qa/components/QaBugUrgentAction';
import type { QaBugScope } from '@/features/qa/hooks/use-qa-bug-kind-actions';
import { QA_BUG_ENV_LABEL } from '@/features/qa/lib/bug-labels';
import {
  bugWorkKind,
  QA_BUG_WORK,
  type QaBugWork,
} from '@/features/qa/lib/bug-work';
import { Button, Select, TextArea } from '@/ui';

type ReverifyInput = {
  result: 'pass' | 'fail';
  environment: (typeof QaBugEnvironment.options)[number];
  memo: string;
};

export function QaBugWorkPanel({
  item,
  scope,
  userId,
  pending,
  onNeedsRepro,
  onStartFix,
  onFix,
  onReverify,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  userId: string;
  pending: boolean;
  onNeedsRepro: () => void;
  onStartFix: () => void;
  onFix: () => void;
  onReverify: (input: ReverifyInput) => void;
}) {
  const verifier = item.fixes.at(-1)?.verifier ?? item.createdBy;
  const kind = bugWorkKind({
    status: item.status,
    userId,
    assigneeId: item.assignee?.userId ?? null,
    reporterId: item.createdBy.userId,
    verifierId: verifier.userId,
  });
  if (kind === QA_BUG_WORK.none) {
    return null;
  }
  if (kind === QA_BUG_WORK.reverify) {
    return (
      <ReverifyForm
        pending={pending}
        verifierName={verifier.name}
        defaultEnv={item.environment ?? QaBugEnvironment.enum.stg}
        onReverify={onReverify}
      />
    );
  }
  return (
    <AssigneeActions
      item={item}
      scope={scope}
      kind={kind}
      pending={pending}
      onNeedsRepro={onNeedsRepro}
      onStartFix={onStartFix}
      onFix={onFix}
    />
  );
}

function workTitle(item: QaBugDetail): string {
  return item.reopened
    ? qaBugRoundLabel(item.kind, item.fixRound + 1)
    : '내 작업';
}

function AssigneeActions({
  item,
  scope,
  kind,
  pending,
  onNeedsRepro,
  onStartFix,
  onFix,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  kind: QaBugWork;
  pending: boolean;
  onNeedsRepro: () => void;
  onStartFix: () => void;
  onFix: () => void;
}) {
  const incident = item.kind === QaBugKind.enum.incident;
  return (
    <section className="flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <h2 className="text-body-sm font-semibold text-text">
        {workTitle(item)}
      </h2>
      {incident && (
        <div className="flex">
          <QaBugUrgentAction item={item} scope={scope} pending={pending} />
        </div>
      )}
      <div className="flex gap-2">
        {kind !== QA_BUG_WORK.assigneeRepro && (
          <Button
            variant="secondary"
            className="flex-1"
            disabled={pending}
            onClick={onNeedsRepro}
          >
            재현 필요
          </Button>
        )}
        {kind === QA_BUG_WORK.assigneeFixing ? (
          <Button
            className="flex-1"
            disabled={pending}
            leadingIcon={<Check aria-hidden />}
            onClick={onFix}
          >
            {incident ? '근본 조치 기록' : '수정함'}
          </Button>
        ) : (
          <Button className="flex-1" disabled={pending} onClick={onStartFix}>
            수정 시작
          </Button>
        )}
      </div>
    </section>
  );
}

function ReverifyForm({
  pending,
  verifierName,
  defaultEnv,
  onReverify,
}: {
  pending: boolean;
  verifierName: string;
  defaultEnv: (typeof QaBugEnvironment.options)[number];
  onReverify: (input: ReverifyInput) => void;
}) {
  const [environment, setEnvironment] = useState(defaultEnv);
  const [memo, setMemo] = useState('');
  return (
    <section className="flex flex-col gap-3 border-t border-border-subtle px-5 py-4">
      <div className="flex items-center gap-2">
        <h2 className="text-body-sm font-semibold text-text">2차 재검증</h2>
        <Select
          label="재검증 환경"
          hideLabel
          size="sm"
          value={environment}
          options={QaBugEnvironment.options.map((value) => ({
            value,
            label: QA_BUG_ENV_LABEL[value],
          }))}
          onChange={setEnvironment}
        />
      </div>
      <p className="text-caption text-text-tertiary">
        요청 대상: {verifierName}
      </p>
      <TextArea
        label="메모"
        placeholder="메모"
        value={memo}
        onChange={(event) => setMemo(event.currentTarget.value)}
      />
      <ReverifyButtons
        pending={pending}
        failReady={memo.trim() !== ''}
        onFail={() =>
          onReverify({
            result: QaBugReverifyResult.enum.fail,
            environment,
            memo,
          })
        }
        onPass={() =>
          onReverify({
            result: QaBugReverifyResult.enum.pass,
            environment,
            memo,
          })
        }
      />
    </section>
  );
}

function ReverifyButtons({
  pending,
  failReady,
  onFail,
  onPass,
}: {
  pending: boolean;
  failReady: boolean;
  onFail: () => void;
  onPass: () => void;
}) {
  return (
    <div className="flex gap-2">
      <Button
        variant="secondary"
        className="flex-1"
        disabled={pending || !failReady}
        onClick={onFail}
      >
        재검증 실패
      </Button>
      <Button
        className="flex-1"
        disabled={pending}
        leadingIcon={<Check aria-hidden />}
        onClick={onPass}
      >
        재검증 통과
      </Button>
    </div>
  );
}
