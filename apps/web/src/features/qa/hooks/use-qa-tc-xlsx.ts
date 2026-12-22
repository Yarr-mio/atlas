import type { QaTcSheet } from '@polaris/schema';
import { useRef, useState } from 'react';
import type { QaTcXlsxSheet } from '@/features/qa/lib/qa-tc-xlsx-cells';
import {
  convertXlsxSheets,
  type QaTcXlsxConversion,
} from '@/features/qa/lib/qa-tc-xlsx-convert';
import { readXlsxFile } from '@/features/qa/lib/qa-tc-xlsx-file';
import type { QaTcHeaderRows } from '@/features/qa/lib/qa-tc-xlsx-mapping';

export interface QaTcXlsxPending {
  sheets: QaTcSheet[];
  fromEmpty: boolean;
}

interface PickedXlsx {
  name: string;
  sheets: QaTcXlsxSheet[];
}

const DEFAULT_HEADER_ROWS: QaTcHeaderRows = 1;

/** xlsx 파일 선택, 읽기 오류, 머리글 줄 수에 따른 미리보기 */
export function useQaTcXlsx() {
  const inputRef = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [picked, setPicked] = useState<PickedXlsx | null>(null);
  const [message, setMessage] = useState<string | undefined>();
  const [headerRows, setHeaderRows] =
    useState<QaTcHeaderRows>(DEFAULT_HEADER_ROWS);
  const [reading, setReading] = useState(false);

  const onPicked = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    request.current += 1;
    const current = request.current;
    setMessage(undefined);
    setReading(true);
    const result = await readXlsxFile(file);
    if (current !== request.current) {
      return;
    }
    setReading(false);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setHeaderRows(DEFAULT_HEADER_ROWS);
    setPicked({ name: file.name, sheets: result.sheets });
  };

  const preview: QaTcXlsxConversion | null = picked
    ? convertXlsxSheets(picked.sheets, headerRows)
    : null;

  return {
    inputRef,
    picked,
    preview,
    message,
    reading,
    headerRows,
    setHeaderRows,
    onPicked,
    clearMessage: () => setMessage(undefined),
    close: () => setPicked(null),
    open: () => inputRef.current?.click(),
  };
}
