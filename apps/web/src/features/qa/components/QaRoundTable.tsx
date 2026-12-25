import type { QaRoundResult } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { Fragment } from 'react';
import {
  QA_ROUND_COUNTS,
  QA_ROUND_LABEL,
  QA_ROUND_NO_BUG,
  roundBugLabel,
} from '@/features/qa/lib/completion';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const HEAD_CELL = 'h-9 border-b border-border px-3 font-medium';
const NARROW = 'w-30';

interface ProjectScope {
  ws: string;
  projectKey: string;
}

/** 리포트 번호 목록, 누르면 상세로 이동 */
function RoundBugs({
  result,
  ws,
  projectKey,
}: ProjectScope & { result: QaRoundResult }) {
  if (result.bugs.length === 0) {
    return QA_ROUND_NO_BUG[result.round];
  }
  return result.bugs.map((bug, index) => (
    <Fragment key={bug.key}>
      {index > 0 && ' · '}
      <Link
        to="/w/$ws/p/$projectKey/qa/bugs/$bugKey"
        params={{ ws, projectKey, bugKey: bug.key }}
        className={cx('rounded-sm hover:underline', FOCUS_RING)}
      >
        {roundBugLabel(bug)}
      </Link>
    </Fragment>
  ));
}

/** L09 회차별 결과, 2차 결과 열이 없으면 1차 줄만 표시 */
export function QaRoundTable({
  rounds,
  ws,
  projectKey,
}: ProjectScope & { rounds: readonly QaRoundResult[] }) {
  return (
    <div className="overflow-x-auto rounded-control border border-border bg-surface">
      <table
        aria-label="회차별 결과"
        className="w-full min-w-180 table-fixed text-left"
      >
        <thead className="bg-surface-subtle text-caption text-text-secondary">
          <tr>
            <th className={cx(HEAD_CELL, NARROW)}>회차</th>
            {QA_ROUND_COUNTS.map(({ key, label }) => (
              <th key={key} className={cx(HEAD_CELL, NARROW)}>
                {label}
              </th>
            ))}
            <th className={HEAD_CELL}>버그</th>
          </tr>
        </thead>
        <tbody className="text-body-sm text-text [&_td]:h-10 [&_td]:px-3 [&_td]:py-2 [&_tr]:border-b [&_tr]:border-border-subtle [&_tr:last-child]:border-b-0">
          {rounds.map((result) => (
            <tr key={result.round}>
              <td className="text-text-secondary">
                {QA_ROUND_LABEL[result.round]}
              </td>
              {QA_ROUND_COUNTS.map(({ key }) => (
                <td key={key}>{result.counts[key]}</td>
              ))}
              <td className="break-words">
                <RoundBugs result={result} ws={ws} projectKey={projectKey} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
