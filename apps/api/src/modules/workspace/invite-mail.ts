import type { InviteRole } from '@polaris/schema';
import type { MailMessage } from '@/infra/mail/index.ts';
import { EMAIL_INVITE_DAYS } from '@/modules/workspace/invite-token.ts';

export interface InviteMailInput {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: InviteRole;
  /** A03 초대 수락 링크 */
  url: string;
}

/** 이메일 초대 · 다시 보내기 메일 내용 (AC-5 · AC-7) */
export function inviteMail(input: InviteMailInput): MailMessage {
  return {
    to: input.to,
    subject: `[Polaris Atlas] ${input.inviterName}님이 ${input.workspaceName}에 초대했습니다`,
    text: [
      `${input.inviterName}님이 Polaris Atlas의 ${input.workspaceName}에 초대했습니다.`,
      '',
      `팀: ${input.workspaceName}`,
      `초대한 사람: ${input.inviterName}`,
      `팀 역할: ${input.role}`,
      `만료: ${EMAIL_INVITE_DAYS}일 안에 수락해 주세요. 다시 보내면 이전 링크는 쓸 수 없습니다.`,
      '',
      '초대 수락:',
      input.url,
      '',
      `${input.to} 주소로 로그인해야 수락할 수 있습니다.`,
      '초대를 예상하지 못했다면 이 메일은 무시해도 됩니다.',
    ].join('\n'),
  };
}
