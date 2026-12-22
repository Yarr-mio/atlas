import type { ComponentType, ReactNode } from 'react';
import type { IssueTarget } from '@/features/issues/lib/links';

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
}

/**
 * 입력칸 종류 목록(순서 = 고르기 상자 순서, 첫 종류가 기본값). W13-02는 댓글만 채우고(comment-composer-kind),
 * W13-03이 진행 기록 종류를 이 배열에 더한다
 */
export function composerKinds(...kinds: readonly ComposerKind[]) {
  return kinds;
}
