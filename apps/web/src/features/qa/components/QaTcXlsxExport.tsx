import type { QaTcContent } from '@polaris/schema';
import { downloadQaTcXlsx } from '@/features/qa/lib/qa-tc-xlsx-export';
import { Button } from '@/ui';

export function QaTcXlsxExport({ content }: { content: QaTcContent }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => downloadQaTcXlsx(content, 'tc.xlsx')}
    >
      엑셀로 내보내기
    </Button>
  );
}
