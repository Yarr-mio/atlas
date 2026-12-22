import { createContext, useContext } from 'react';
import type { QaTcMentionMember } from '@/features/qa/lib/qa-tc-mention';

export interface QaTcMentionContextValue {
  ws: string | undefined;
  members: readonly QaTcMentionMember[];
  requestMembers: () => void;
}

const EMPTY: QaTcMentionContextValue = {
  ws: undefined,
  members: [],
  requestMembers: () => undefined,
};

export const QaTcMentionContext = createContext<QaTcMentionContextValue>(EMPTY);

export function useQaTcMentionContext() {
  return useContext(QaTcMentionContext);
}
