import { useCallback, useState } from 'react';
import { CSV_TOO_LARGE_MESSAGE } from '@/editors/policy/csv/lib/csv-config';
import {
  isCsvTooLarge,
  type PickedCsv,
  readCsvFile,
} from '@/editors/policy/csv/lib/read-csv-file';

/** CSV 고르기: 크기를 먼저 막고(LB-4) 통과하면 읽어 둔다. 문서는 건드리지 않는다 */
export function useCsvFile() {
  const [csv, setCsv] = useState<PickedCsv>();
  const [message, setMessage] = useState<string>();

  const onPicked = useCallback(async (file: File | undefined) => {
    if (!file) {
      return;
    }
    if (isCsvTooLarge(file)) {
      setMessage(CSV_TOO_LARGE_MESSAGE);
      return;
    }
    setMessage(undefined);
    setCsv(await readCsvFile(file));
  }, []);
  const close = useCallback(() => setCsv(undefined), []);
  const clearMessage = useCallback(() => setMessage(undefined), []);

  return { onPicked, csv, close, message, clearMessage };
}
