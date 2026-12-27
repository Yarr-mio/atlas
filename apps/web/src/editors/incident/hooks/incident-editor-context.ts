import type { Member } from '@polaris/schema';
import { createContext, useContext } from 'react';
import type { ImageTools } from '@/editors/prd';

export type IncidentMember = Pick<Member, 'userId' | 'name' | 'email'>;

export interface IncidentEditorValue {
  readonly tools: ImageTools;
  /** Person 칸과 멘션에서 고를 팀원 */
  readonly members: readonly IncidentMember[];
}

export const IncidentEditorContext = createContext<IncidentEditorValue | null>(
  null,
);

export function useIncidentEditor(): IncidentEditorValue {
  const value = useContext(IncidentEditorContext);
  if (!value) {
    throw new Error('IncidentEditorProvider 안에서만 쓴다');
  }
  return value;
}
