import { EmailCodePolicy } from '@polaris/schema';
import type { MailMessage } from '@/infra/mail/index.ts';

/** 인증번호 메일 내용 */
export function emailCodeMail(to: string, code: string): MailMessage {
  return {
    to,
    subject: `Polaris Atlas 로그인 인증번호 ${code}`,
    text: [
      `인증번호: ${code}`,
      '',
      `${EmailCodePolicy.ttlMinutes}분 안에 로그인 화면에 입력해 주세요. 다시 보내면 이전 번호는 쓸 수 없습니다.`,
      '직접 요청하지 않았다면 이 메일은 무시해도 됩니다.',
    ].join('\n'),
  };
}
