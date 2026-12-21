import { describe, expect, it } from 'vitest';
import {
  MAIL_ERROR_MAX_LENGTH,
  mailErrorCode,
  UNKNOWN_MAIL_ERROR,
} from '@/modules/inbox-mail/mail-error-code.ts';

const ADDRESS = 'user-1@example.com';

function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

function codedError(code: string | number, message: string): Error {
  return Object.assign(new Error(message), { code });
}

describe('mailErrorCode', () => {
  it('주소가 든 오류 원문은 버리고 이름만 남긴다', () => {
    const code = mailErrorCode(
      new Error(`Email address is not verified: ${ADDRESS}`),
    );

    expect(code).toBe('Error');
    expect(code).not.toContain(ADDRESS);
  });

  it('SES 오류는 이름(오류 코드)을 남긴다', () => {
    expect(
      mailErrorCode(namedError('MessageRejected', `rejected ${ADDRESS}`)),
    ).toBe('MessageRejected');
  });

  it('SMTP · 시스템 code가 있으면 이름 뒤에 붙인다', () => {
    expect(mailErrorCode(codedError('EENVELOPE', `bad ${ADDRESS}`))).toBe(
      'Error:EENVELOPE',
    );
    expect(mailErrorCode(codedError(550, `550 ${ADDRESS}`))).toBe('Error:550');
  });

  it('코드 꼴이 아닌 이름 · code는 남기지 않는다', () => {
    expect(mailErrorCode(namedError(ADDRESS, 'x'))).toBe(UNKNOWN_MAIL_ERROR);
    expect(mailErrorCode(codedError(`550 ${ADDRESS}`, 'x'))).toBe('Error');
  });

  it('Error가 아닌 값은 알 수 없는 오류로 남긴다', () => {
    expect(mailErrorCode(`실패 ${ADDRESS}`)).toBe(UNKNOWN_MAIL_ERROR);
    expect(mailErrorCode(undefined)).toBe(UNKNOWN_MAIL_ERROR);
  });

  it('길이 상한을 넘으면 자른다', () => {
    const long = namedError('E'.repeat(MAIL_ERROR_MAX_LENGTH * 2), 'x');

    expect(mailErrorCode(long)).toHaveLength(MAIL_ERROR_MAX_LENGTH);
  });
});
