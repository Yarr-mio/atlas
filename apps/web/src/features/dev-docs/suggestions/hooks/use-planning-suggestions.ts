import type { LinkTarget, PlanningSuggestion } from '@polaris/schema';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { FolderTarget } from '@/features/dev-docs/lib/new-doc-form';
import { readPlanningSuggestions } from '@/features/dev-docs/suggestions/api/api';
import {
  isPicked,
  keepTouched,
  suggestionKey,
  type SuggestionPicks,
} from '@/features/dev-docs/suggestions/lib/suggestion';
import { wsKeys } from '@/shared/query/keys';
import { useDebouncedValue } from '@/shared/use-debounced-value';

const TYPING_DEBOUNCE_MS = 250;
const NO_FOLDER = '';
const NEW_FOLDER_PICKS = 'new-folder';
const NO_PICKS: SuggestionPicks = {};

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
  /** 켜면 지금 후보를 붙들고, 끄면 최신 후보를 보인다 */
  hold: (held: boolean) => void;
}

/** 붙든 후보와 그 폴더 */
interface HeldSuggestions {
  folder: string;
  items: PlanningSuggestion[];
}

/** 체크를 기억하는 열쇠. 새 브랜치 폴더는 이름을 고치는 중에도 같은 폴더로 본다 */
function picksKeyOf(target: FolderTarget | null): string {
  if (!target) {
    return NO_FOLDER;
  }
  return 'branchId' in target ? target.branchId : NEW_FOLDER_PICKS;
}

/**
 * 새 문서 창의 기획 연결 후보(D-17)와 체크. 제목을 고치는 동안은 앞 목록을 두고, 폴더가 바뀌면 앞 폴더의 후보는 바로 버린다.
 * 직접 켜고 끈 것은 폴더마다 기억해, 제목이나 새 폴더 이름을 고쳐 후보에서 빠져도 그 폴더에서는 남긴다.
 * 붙든 동안(hold)은 답이 와도 후보를 바꾸지 않는다. 보이는 것과 이어지는 것이 같고, 폴더가 바뀌면 붙든 것도 버린다.
 * 못 불러오면 후보가 없는 것과 같다(문서 만들기를 막지 않는다)
 */
export function usePlanningSuggestions({
  ws,
  projectKey,
  folder: target,
  title,
}: SuggestionInput): PlanningSuggestionState {
  const [picksByFolder, setPicksByFolder] = useState<
    Readonly<Record<string, SuggestionPicks>>
  >({});
  const [held, setHeld] = useState<HeldSuggestions | null>(null);
  const folder = target
    ? new URLSearchParams({ ...target }).toString()
    : NO_FOLDER;
  if (held && held.folder !== folder) {
    setHeld(null);
  }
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
  const picksKey = picksKeyOf(target);
  const picks = picksByFolder[picksKey] ?? NO_PICKS;
  const latest = data?.folder === folder ? data.items : [];
  const items = keepTouched(
    held?.folder === folder ? held.items : latest,
    picks,
  );
  const picked = (suggestion: PlanningSuggestion) =>
    isPicked(suggestion, picks);
  return {
    items,
    isPicked: picked,
    pick: (suggestion, next) =>
      setPicksByFolder((all) => ({
        ...all,
        [picksKey]: {
          ...all[picksKey],
          [suggestionKey(suggestion)]: { suggestion, picked: next },
        },
      })),
    picked: items.filter(picked).map((suggestion) => suggestion.target),
    hold: (on) => setHeld(on ? { folder, items: latest } : null),
  };
}
