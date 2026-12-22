import { type StatusUpdateItem, StatusUpdateKind } from '@polaris/schema';

/** 인계 내용: 다음 할 일은 본문, 주의점 · 마지막 커밋 · 관련 문서는 아래 줄 */
function HandoffDetails({ update }: { update: StatusUpdateItem }) {
  const lines = [
    update.blockers && `주의점: ${update.blockers}`,
    update.commitSha && `마지막 커밋: ${update.commitSha}`,
    update.links.length > 0 && `관련 문서: ${update.links.join(', ')}`,
  ].filter((line): line is string => typeof line === 'string');
  if (lines.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-0.5 text-body-sm text-text-secondary">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** 진행 기록 한 항목의 글(E04): 요약, 인계면 그 아래 세부. 줄 틀(배지 · 누가 · 언제)은 타임라인이 그린다 */
export function StatusUpdateContent({ update }: { update: StatusUpdateItem }) {
  return (
    <>
      <p className="text-body whitespace-pre-wrap text-text">
        {update.summary}
      </p>
      {update.kind === StatusUpdateKind.enum.handoff && (
        <HandoffDetails update={update} />
      )}
    </>
  );
}
