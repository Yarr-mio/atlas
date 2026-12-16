import type { RefObject } from 'react';
import { Toast } from '@/ui/Toast';

export interface FilePickerProps {
  /** 도구 모음 · 빈 문서 카드 버튼이 누르는 숨은 파일 칸 */
  inputRef: RefObject<HTMLInputElement | null>;
  /** 파일 칸의 접근성 이름 */
  label: string;
  accept: string;
  multiple?: boolean;
  onPicked: (files: File[]) => void;
  /** 고른 파일이 막힌 이유. 있으면 화면 아래 가운데 토스트로 보인다 */
  message: string | undefined;
  onDismiss: () => void;
}

/** 숨은 파일 고르기 칸과 막힌 파일 안내 토스트. 같은 파일을 다시 고를 수 있게 고른 뒤 칸을 비운다 */
export function FilePicker({
  inputRef,
  label,
  accept,
  multiple,
  onPicked,
  message,
  onDismiss,
}: FilePickerProps) {
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple={multiple}
        aria-label={label}
        accept={accept}
        onChange={(event) => {
          onPicked(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      {message && (
        <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
          <Toast tone="danger" onDismiss={onDismiss}>
            {message}
          </Toast>
        </div>
      )}
    </>
  );
}
