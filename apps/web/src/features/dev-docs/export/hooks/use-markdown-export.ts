import type { MarkdownVariant } from '@polaris/schema';
import { exportApi } from '@/features/dev-docs/export/api/api';
import { downloadFile } from '@/shared/export';
import { useAction } from '@/shared/use-action';

const MARKDOWN_TYPE = 'text/markdown;charset=utf-8';
const FAILED = '내보내지 못했습니다. 다시 시도해 주세요.';
const done = () => undefined;

export interface ExportTarget {
  ws: string;
  projectKey: string;
  devDocId: string;
}

/** 고른 본문을 서버에서 받아 .md 파일로 내려받는다 */
export function useMarkdownExport({ ws, projectKey, devDocId }: ExportTarget) {
  const action = useAction(done, FAILED);
  const exportVariant = (variant: MarkdownVariant) =>
    action.run(async () => {
      const file = await exportApi.markdown(ws, projectKey, devDocId, variant);
      downloadFile(
        new Blob([file.markdown], { type: MARKDOWN_TYPE }),
        file.fileName,
      );
    });
  return { exportVariant, busy: action.busy, message: action.message };
}
