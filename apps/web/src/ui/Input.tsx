import { useId } from 'react';
import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from 'react';
import { cx } from '@/ui/cx';

export type InputSize = 'md' | 'lg';

const BOX_CLASS =
  'flex w-full gap-2 rounded-control border border-border bg-surface px-3 text-text focus-within:border-border-focus focus-within:shadow-focus has-[[aria-invalid=true]]:border-border-danger has-disabled:bg-surface-muted has-disabled:text-text-disabled';

const CONTROL_CLASS =
  'min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-text-placeholder disabled:cursor-not-allowed';

const SIZE_CLASS: Record<InputSize, string> = {
  md: 'h-9 items-center',
  lg: 'h-11 items-center',
};

interface FieldProps {
  label?: string;
  help?: string;
  error?: string;
}

function useFieldIds() {
  const id = useId();
  return { inputId: `${id}-input`, messageId: `${id}-message` };
}

interface FieldFrameProps extends FieldProps {
  inputId: string;
  messageId: string;
  className?: string;
  children: ReactNode;
}

function FieldFrame({
  label,
  help,
  error,
  inputId,
  messageId,
  className,
  children,
}: FieldFrameProps) {
  const message = error ?? help;
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={inputId} className="text-body-sm font-medium text-text">
          {label}
        </label>
      )}
      {children}
      {message && (
        <p
          id={messageId}
          className={cx(
            'text-caption',
            error ? 'text-text-danger' : 'text-text-tertiary',
          )}
        >
          {message}
        </p>
      )}
    </div>
  );
}

function describedBy({ help, error }: FieldProps, messageId: string) {
  return error || help ? messageId : undefined;
}

export interface InputProps
  extends
    Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'prefix'>,
    FieldProps {
  size?: InputSize;
  leadingIcon?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
}

export function Input({
  label,
  help,
  error,
  size = 'md',
  leadingIcon,
  prefix,
  suffix,
  className,
  ...rest
}: InputProps) {
  const { inputId, messageId } = useFieldIds();
  return (
    <FieldFrame
      label={label}
      help={help}
      error={error}
      inputId={inputId}
      messageId={messageId}
      className={className}
    >
      <div className={cx(BOX_CLASS, SIZE_CLASS[size])}>
        {leadingIcon && (
          <span className="flex text-icon [&_svg]:size-4">{leadingIcon}</span>
        )}
        {prefix && <span className="text-text-tertiary">{prefix}</span>}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy({ help, error }, messageId)}
          className={CONTROL_CLASS}
          {...rest}
        />
        {suffix && <span className="text-text-tertiary">{suffix}</span>}
      </div>
    </FieldFrame>
  );
}

export interface TextAreaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldProps {}

export function TextArea({
  label,
  help,
  error,
  className,
  ...rest
}: TextAreaProps) {
  const { inputId, messageId } = useFieldIds();
  return (
    <FieldFrame
      label={label}
      help={help}
      error={error}
      inputId={inputId}
      messageId={messageId}
      className={className}
    >
      <div className={cx(BOX_CLASS, 'min-h-24 py-2')}>
        <textarea
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy({ help, error }, messageId)}
          className={cx(CONTROL_CLASS, 'resize-none')}
          {...rest}
        />
      </div>
    </FieldFrame>
  );
}
