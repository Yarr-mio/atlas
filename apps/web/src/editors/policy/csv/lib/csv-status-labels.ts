import type {
  PolicyImportInvalid,
  PolicyImportStatus,
} from '@polaris/doc-model';
import type { BadgeTone } from '@/ui';

export const STATUS_LABEL: Record<
  PolicyImportStatus['kind'],
  { label: string; tone: BadgeTone }
> = {
  new: { label: '새 행', tone: 'success' },
  conflict: { label: '코드 겹침', tone: 'warning' },
  invalid: { label: '잘못된 행', tone: 'danger' },
};

export const INVALID_LABEL: Record<PolicyImportInvalid, string> = {
  empty: '빈 행',
  no_code: '정책 코드 없음',
  duplicate: '파일 안 코드 중복',
  too_wide: '열 이름보다 칸이 많음',
};

export const SKIP = 'skip';
export const OVERWRITE = 'overwrite';
export type ConflictChoice = typeof SKIP | typeof OVERWRITE;

export const CHOICE_OPTIONS: { value: ConflictChoice; label: string }[] = [
  { value: SKIP, label: '건너뛰기' },
  { value: OVERWRITE, label: '덮어쓰기' },
];
