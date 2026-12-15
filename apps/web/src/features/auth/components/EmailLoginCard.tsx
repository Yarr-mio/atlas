import { EmailCodePolicy } from '@polaris/schema';
import { type FormEvent, useId, useState } from 'react';
import { Button, cx, Input } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';
import { AuthCard } from '@/features/auth/components/AuthCard';
import { CodeInput } from '@/features/auth/components/CodeInput';
import { useEmailLogin } from '@/features/auth/hooks/useEmailLogin';

export interface EmailLoginCardProps {
  /** A01로 돌아간다 (다른 방법으로 로그인) */
  onBack: () => void;
  /** 인증번호 확인 뒤 이동 (로그인됨 · 막힌 로그인 안내) */
  onComplete: (redirectTo: string) => void;
}

type EmailLogin = ReturnType<typeof useEmailLogin>;

const TITLE = '이메일로 계속하기';

const TEXT_BUTTON = cx(
  'rounded-control px-2 py-1 text-body-sm hover:bg-surface-hover disabled:cursor-not-allowed disabled:text-text-disabled',
  FOCUS_RING,
);

function submitWith(action: () => void) {
  return (event: FormEvent) => {
    event.preventDefault();
    action();
  };
}

/** 1단계: 주소 입력 → 인증번호 받기 */
function AddressStep({
  login,
  onBack,
}: {
  login: EmailLogin;
  onBack: () => void;
}) {
  const [email, setEmail] = useState('');
  return (
    <AuthCard title={TITLE}>
      <form
        className="flex flex-col gap-4"
        onSubmit={submitWith(() => void login.send(email))}
      >
        <Input
          label="이메일"
          type="email"
          size="lg"
          autoComplete="email"
          autoFocus
          required
          value={email}
          error={login.error ?? undefined}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <Button
          type="submit"
          size="lg"
          disabled={login.pending || email.trim() === ''}
        >
          인증번호 받기
        </Button>
      </form>
      <Button variant="ghost" onClick={onBack}>
        다른 방법으로 로그인
      </Button>
    </AuthCard>
  );
}

/** 보낸 주소 · 변경 */
function SentTo({ email, onChange }: { email: string; onChange: () => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">이메일</span>
      <div className="flex h-11 items-center gap-2 rounded-control bg-surface-subtle px-3 text-body text-text">
        <span className="min-w-0 flex-1 truncate">{email}</span>
        <button
          type="button"
          className={cx(TEXT_BUTTON, 'text-text-accent')}
          onClick={onChange}
        >
          변경
        </button>
      </div>
    </div>
  );
}

function Message({ id, login }: { id: string; login: EmailLogin }) {
  return login.error ? (
    <p id={id} role="alert" className="text-caption text-text-danger">
      {login.error}
    </p>
  ) : (
    <p id={id} aria-live="polite" className="text-caption text-text-tertiary">
      {login.status}
    </p>
  );
}

interface CodeStepProps {
  login: EmailLogin;
  sentTo: string;
  onBack: () => void;
}

/** 2단계: 같은 화면에서 인증번호 입력 · 다시 보내기 */
function CodeStep({ login, sentTo, onBack }: CodeStepProps) {
  const [code, setCode] = useState('');
  const messageId = useId();
  return (
    <AuthCard title={TITLE}>
      <form
        className="flex flex-col gap-4"
        onSubmit={submitWith(() => void login.verify(code))}
      >
        <SentTo email={sentTo} onChange={login.changeEmail} />
        <div className="flex flex-col gap-1.5">
          <span className="text-body-sm font-medium text-text">인증번호</span>
          <CodeInput
            value={code}
            onChange={setCode}
            invalid={login.error !== null}
            disabled={login.pending}
            describedBy={messageId}
          />
          <Message id={messageId} login={login} />
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={login.pending || code.length < EmailCodePolicy.length}
        >
          확인
        </Button>
      </form>
      <div className="flex justify-between">
        <button
          type="button"
          className={cx(TEXT_BUTTON, 'text-text')}
          disabled={login.pending}
          onClick={() => {
            setCode('');
            void login.resend();
          }}
        >
          다시 보내기
        </button>
        <button
          type="button"
          className={cx(TEXT_BUTTON, 'text-text')}
          onClick={onBack}
        >
          다른 방법으로 로그인
        </button>
      </div>
    </AuthCard>
  );
}

/** A02 이메일 인증번호 (AC-9): 주소 입력 → 번호 발송 → 같은 화면에서 입력 */
export function EmailLoginCard({ onBack, onComplete }: EmailLoginCardProps) {
  const login = useEmailLogin(onComplete);
  return login.sentTo === null ? (
    <AddressStep login={login} onBack={onBack} />
  ) : (
    <CodeStep login={login} sentTo={login.sentTo} onBack={onBack} />
  );
}
