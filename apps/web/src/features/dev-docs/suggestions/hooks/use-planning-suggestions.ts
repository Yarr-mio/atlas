import type { LinkTarget, PlanningSuggestion } from '@polaris/schema';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { FolderTarget } from '@/features/dev-docs/lib/new-doc-form';
import { readPlanningSuggestions } from '@/features/dev-docs/suggestions/api/api';
import {
  isPicked,
  suggestionKey,
  type SuggestionPicks,
} from '@/features/dev-docs/suggestions/lib/suggestion';
import { wsKeys } from '@/shared/query/keys';
import { useDebouncedValue } from '@/shared/use-debounced-value';

const TYPING_DEBOUNCE_MS = 250;
const NO_FOLDER = '';

export interface SuggestionInput {
  ws: string;
  projectKey: string;
  /** 문서가 들어갈 폴더. 공통 문서이거나 아직 정하지 못했으면 null(후보 없음) */
  folder: FolderTarget | null;
  title: string;
}

export interface PlanningSuggestionState {
  items: PlanningSuggestion[];
  isPicked: (suggestion: PlanningSuggestion) => boolean;
  pick: (suggestion: PlanningSuggestion, picked: boolean) => void;
  /** 지금 체크된 항목 */
  picked: LinkTarget[];
}

/**
 * 새 문서 창의 기획 연결 후보(D-17)와 체크. 제목을 고치는 동안은 앞 목록을 두고, 폴더가 바뀌면 앞 폴더의 후보는 바로 버린다.
 * 못 불러오면 후보가 없는 것과 같다(문서 만들기를 막지 않는다)
 */
export function usePlanningSuggestions({
  ws,
  projectKey,
  folder: target,
  title,
}: SuggestionInput): PlanningSuggestionState {
  const [picks, setPicks] = useState<SuggestionPicks>({});
  const folder = target
    ? new URLSearchParams({ ...target }).toString()
    : NO_FOLDER;
  const settledFolder = useDebouncedValue(folder, TYPING_DEBOUNCE_MS);
  const settledTitle = useDebouncedValue(title.trim(), TYPING_DEBOUNCE_MS);
  const { data } = useQuery({
    queryKey: wsKeys.planningSuggestions(ws, projectKey, folder, settledTitle),
    queryFn: async () => ({
      folder,
      ...(await readPlanningSuggestions(ws, projectKey, {
        folder,
        title: settledTitle,
      })),
    }),
    enabled: folder !== NO_FOLDER && folder === settledFolder,
    placeholderData: keepPreviousData,
  });
  const items = data?.folder === folder ? data.items : [];
  const picked = (suggestion: PlanningSuggestion) =>
    isPicked(suggestion, picks);
  return {
    items,
    isPicked: picked,
    pick: (suggestion, next) =>
      setPicks((all) => ({ ...all, [suggestionKey(suggestion)]: next })),
    picked: items.filter(picked).map((suggestion) => suggestion.target),
  };
}
