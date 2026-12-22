import {
  lazy,
  Suspense,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { QaTcContent } from '@polaris/schema';
import { QaTcMentionContext } from '@/features/qa/hooks/qa-tc-mention-context';
import {
  hasQaTcMention,
  type QaTcMentionMember,
} from '@/features/qa/lib/qa-tc-mention';

const Loader = lazy(async () => ({
  default: (await import('@/features/qa/components/QaTcMentionMemberLoader'))
    .QaTcMentionMemberLoader,
}));

export function contentHasMention(content: QaTcContent): boolean {
  return content.sheets.some((sheet) => {
    const envIds = new Set(
      sheet.columns
        .filter((column) => column.kind !== undefined)
        .map((column) => column.id),
    );
    return sheet.rows.some(
      (row) =>
        hasQaTcMention(row.note) ||
        Object.entries(row.cells).some(
          ([columnId, value]) => !envIds.has(columnId) && hasQaTcMention(value),
        ),
    );
  });
}

/** 태그가 있거나 멘션 입력 뒤 팀원 목록 조회 */
export function QaTcMentionProvider({
  ws,
  content,
  children,
}: {
  ws: string | undefined;
  content: QaTcContent;
  children: ReactNode;
}) {
  const [requested, setRequested] = useState(false);
  const [members, setMembers] = useState<readonly QaTcMentionMember[]>([]);
  const requestMembers = useCallback(() => setRequested(true), []);
  const load = ws !== undefined && (requested || contentHasMention(content));
  const value = useMemo(
    () => ({ ws, members, requestMembers }),
    [ws, members, requestMembers],
  );
  return (
    <QaTcMentionContext value={value}>
      {children}
      {load && (
        <Suspense fallback={null}>
          <Loader ws={ws} onMembers={setMembers} />
        </Suspense>
      )}
    </QaTcMentionContext>
  );
}
