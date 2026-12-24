import type { AgentScope } from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export interface AgentScopeMeta {
  scope: AgentScope;
  label: string;
  description: string;
  tone: BadgeTone;
}

export const AGENT_SCOPE_META: Record<AgentScope, AgentScopeMeta> = {
  read: {
    scope: 'read',
    label: '읽기',
    description: '팀 · 프로젝트 · 문서 · 이슈 · QA 내용을 조회합니다.',
    tone: 'neutral',
  },
  comment: {
    scope: 'comment',
    label: '댓글',
    description: '문서와 이슈에 댓글을 작성합니다.',
    tone: 'info',
  },
  propose: {
    scope: 'propose',
    label: '제안만',
    description: '기획 문서 수정안을 제안으로만 등록합니다.',
    tone: 'review',
  },
  write: {
    scope: 'write',
    label: '문서 쓰기',
    description: '기획 · 개발 문서에 내용을 생성하거나 수정합니다.',
    tone: 'warning',
  },
  'issue:write': {
    scope: 'issue:write',
    label: '이슈 쓰기',
    description: '이슈를 생성하거나 상태·진행 기록을 변경합니다.',
    tone: 'warning',
  },
  'qa:write': {
    scope: 'qa:write',
    label: 'QA 쓰기',
    description: 'QA 테스트 케이스와 버그 리포트를 작성·수정합니다.',
    tone: 'danger',
  },
};

export const AGENT_SCOPES: readonly AgentScopeMeta[] = [
  AGENT_SCOPE_META.read,
  AGENT_SCOPE_META.comment,
  AGENT_SCOPE_META.propose,
  AGENT_SCOPE_META.write,
  AGENT_SCOPE_META['issue:write'],
  AGENT_SCOPE_META['qa:write'],
];
