import { useCallback, useRef, useState } from 'react';
import {
  type PickedOpenApi,
  pickOpenApi,
} from '@/editors/api-spec/openapi/lib/openapi-file';

/** OpenAPI 파일 고르기: 읽어서 미리보기로 넘기거나, 받지 않는 이유를 알린다 */
export function useOpenApiImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<PickedOpenApi>();
  const [message, setMessage] = useState<string>();

  const onPicked = useCallback(async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setMessage(undefined);
    const pick = await pickOpenApi(file);
    if ('message' in pick) {
      setMessage(pick.message);
    } else {
      setPicked(pick.picked);
    }
  }, []);
  return {
    inputRef,
    choose: () => inputRef.current?.click(),
    onPicked,
    picked,
    close: () => setPicked(undefined),
    message,
    clearMessage: () => setMessage(undefined),
  };
}
