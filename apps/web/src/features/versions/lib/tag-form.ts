import {
  compareVersionLabels,
  labelNotGreaterMessage,
  nextVersionLabels,
  VERSION_LABEL_FORMAT_MESSAGE,
  VersionLabel,
  type VersionStatus,
} from '@polaris/schema';

export const SAVING_NOTICE =
  '저장 중… 방금 고친 내용이 저장되면 태그를 달 수 있습니다.';
export const NOTHING_SAVED_NOTICE =
  '아직 저장된 내용이 없습니다. 내용을 입력한 뒤 버전을 다세요.';

export interface VersionNotes {
  changeSummary: string;
  changeReason: string;
}

export interface TagForm extends VersionNotes {
  label: string;
}

/** 번호 칸 오류(CD-13): 형식이 틀리거나 가장 큰 태그보다 크지 않으면 문구. 비어 있으면 문구 없음 */
export function labelProblem(label: string, max: string | null): string | null {
  const value = label.trim();
  if (value === '') {
    return null;
  }
  if (!VersionLabel.safeParse(value).success) {
    return VERSION_LABEL_FORMAT_MESSAGE;
  }
  if (max !== null && compareVersionLabels(value, max) <= 0) {
    return labelNotGreaterMessage(max);
  }
  return null;
}

/** 변경 노트(CD-14): 노트가 선택이면 언제나 됨, 아니면 두 칸 모두 공백이 아니어야 한다 */
export function notesReady(notes: VersionNotes, optional: boolean): boolean {
  return (
    optional ||
    (notes.changeSummary.trim() !== '' && notes.changeReason.trim() !== '')
  );
}

/** 고친 노트가 저장된 노트와 다른지. 앞뒤 공백 · 빈 칸(null)은 서버와 같게 본다 */
export function notesChanged(
  saved: { changeSummary: string | null; changeReason: string | null },
  notes: VersionNotes,
): boolean {
  return (
    notes.changeSummary.trim() !== (saved.changeSummary ?? '') ||
    notes.changeReason.trim() !== (saved.changeReason ?? '')
  );
}

/** `태그 달기`를 켤 수 있는 입력인지. 첫 태그는 노트 선택(AC-CD-07), 두 번째부터 둘 다 필수(AC-CD-02) */
export function tagFormReady(form: TagForm, status: VersionStatus): boolean {
  return (
    form.label.trim() !== '' &&
    labelProblem(form.label, status.maxLabel) === null &&
    notesReady(form, !status.tagged)
  );
}

/** 입력과 무관하게 지금 태그를 달 수 없는 까닭(저장 지연 · 저장된 내용 없음). 없으면 null */
export function tagBlocker(
  status: VersionStatus,
  unsaved: boolean,
): string | null {
  if (unsaved) {
    return SAVING_NOTICE;
  }
  return status.saved ? null : NOTHING_SAVED_NOTICE;
}

/** 창을 열 때 번호 칸의 처음 값: 사전 버전 뒤면 그 정식 번호, 첫 태그면 1.0.0, 그 밖에는 다음 minor */
export function initialLabel(status: VersionStatus): string {
  const next = nextVersionLabels(status.maxLabel);
  return next.release ?? (status.tagged ? next.minor : next.major);
}
