import { HttpStatus } from '@nestjs/common';
import {
  type CreateVersionTagInput,
  compareVersionLabels,
  ErrorCode,
  labelNotGreaterMessage,
  maxVersionLabel,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';

const NOTE_FIELDS = ['changeSummary', 'changeReason'] as const;
const NOTE_REQUIRED_MESSAGE =
  '두 번째 태그부터 무엇을 · 왜 바꿨는지 모두 써야 합니다.';
const FIELD_REQUIRED_MESSAGE = '비어 있습니다.';

export interface VersionNotes {
  changeSummary: string | null;
  changeReason: string | null;
}

function assertGreater(label: string, max: string | null): void {
  if (max !== null && compareVersionLabels(label, max) <= 0) {
    throw new AppError(
      ErrorCode.VersionLabelNotGreater,
      HttpStatus.CONFLICT,
      labelNotGreaterMessage(max),
    );
  }
}

type NotesInput = Partial<Record<keyof VersionNotes, string>>;

/** 변경 노트 판정(CD-14): 첫 태그만 선택이고 그 뒤 태그는 두 칸 모두 필수다. 빈 칸은 null로 돌려준다 */
export function checkNotes(input: NotesInput, firstTag: boolean): VersionNotes {
  const notes: VersionNotes = {
    changeSummary: input.changeSummary || null,
    changeReason: input.changeReason || null,
  };
  const missing = NOTE_FIELDS.filter((field) => notes[field] === null);
  if (!firstTag && missing.length > 0) {
    throw new AppError(
      ErrorCode.VersionNoteRequired,
      HttpStatus.BAD_REQUEST,
      NOTE_REQUIRED_MESSAGE,
      {
        errors: missing.map((path) => ({
          path,
          message: FIELD_REQUIRED_MESSAGE,
        })),
      },
    );
  }
  return notes;
}

/**
 * 이미 단 태그에 비춘 태그 입력 판정: 번호는 모든 태그 중 가장 큰 것보다 커야 하고(CD-13),
 * 변경 노트는 첫 태그만 선택이다(CD-14). 빈 칸은 null로 돌려준다
 */
export function checkTagInput(
  input: CreateVersionTagInput,
  labels: readonly string[],
): VersionNotes {
  const max = maxVersionLabel(labels);
  assertGreater(input.label, max);
  return checkNotes(input, max === null);
}
