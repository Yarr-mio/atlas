import type { ComponentType, ReactNode } from 'react';
import type { IssueTarget } from '@/features/issues/lib/links';
import type { SelectSize } from '@/ui';

/** 입력칸 종류 하나의 입력 영역이 받는 것 */
export interface ComposerInputProps {
  issue: IssueTarget;
  /** 종류 고르기 상자(종류가 둘 이상일 때만). 입력 영역이 보내기 버튼 옆에 둔다 */
  kindPicker: ReactNode;
}

/** 타임라인 입력칸 종류(E04: 진척 · 막힘 · 인계 · 종료 · 댓글) */
export interface ComposerKind {
  id: string;
  /** 고르기 상자 글 */
  label: string;
  Input: ComponentType<ComposerInputProps>;
  /** 종류 고르기 상자 크기. 같은 줄의 버튼 높이에 맞춘다. 기본은 md */
  pickerSize?: SelectSize;
}
