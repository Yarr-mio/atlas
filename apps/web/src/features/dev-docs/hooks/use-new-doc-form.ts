import { useState } from 'react';
import { useDevDocTree } from '@/features/dev-docs/hooks/use-dev-docs';
import {
  folderTarget,
  initialNewDevDocForm,
  type NewDevDocForm,
  newDocRequest,
} from '@/features/dev-docs/lib/new-doc-form';

/** 새 문서 창의 입력 값과 거기서 나오는 요청 · 폴더. 트리를 읽기 전에는 비어 있다 */
export function useNewDocForm(ws: string, projectKey: string, common: boolean) {
  const { data: tree } = useDevDocTree(ws, projectKey);
  const [draft, setDraft] = useState<NewDevDocForm>();
  if (!tree) {
    return { fields: null, request: null, folder: null, title: '' };
  }
  const form = draft ?? initialNewDevDocForm(tree, common);
  return {
    fields: { tree, form, onChange: setDraft },
    request: newDocRequest(tree, form),
    folder: folderTarget(tree, form),
    title: form.title,
  };
}
