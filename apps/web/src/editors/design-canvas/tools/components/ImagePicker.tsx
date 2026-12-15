import { ASSET_IMAGE_MIME_TYPES } from '@polaris/schema';
import type { RefObject } from 'react';
import { imageFiles } from '@/editors/design-canvas/tools/hooks/use-image-insert';
import { Toast } from '@/ui';

export interface ImagePickerProps {
  inputRef: RefObject<HTMLInputElement | null>;
  onPicked: (files: File[]) => void;
  /** 막힌 이유(LB-4: 형식 · 크기) */
  message: string | undefined;
  onDismiss: () => void;
}

/** 이미지 도구의 파일 고르기와 막힌 이미지 안내 */
export function ImagePicker({
  inputRef,
  onPicked,
  message,
  onDismiss,
}: ImagePickerProps) {
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple
        aria-label="이미지 파일"
        accept={ASSET_IMAGE_MIME_TYPES.join(',')}
        onChange={(event) => {
          onPicked(imageFiles(event.target.files ?? []));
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
