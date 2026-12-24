import type { VersionStatus } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  initialLabel,
  notesChanged,
  labelProblem,
  NOTHING_SAVED_NOTICE,
  SAVING_NOTICE,
  tagBlocker,
  tagFormReady,
} from '@/features/versions/lib/tag-form';

const UNTAGGED: VersionStatus = {
  currentLabel: null,
  changing: false,
  tagged: false,
  maxLabel: null,
  saved: true,
  currentApproved: false,
  draftChangeSummary: null,
  draftChangeReason: null,
};
const TAGGED: VersionStatus = {
  currentLabel: '1.1.0',
  changing: true,
  tagged: true,
  maxLabel: '1.1.0',
  saved: true,
  currentApproved: false,
  draftChangeSummary: null,
  draftChangeReason: null,
};
const SUMMARY_TEXT = 'FR-02 추가';
const NOTES = { changeSummary: SUMMARY_TEXT, changeReason: '가입 흐름 보완' };

describe('번호 칸 (CD-13 · AC-CD-09)', () => {
  it('가장 큰 태그보다 작거나 같으면 그 번호를 들어 알린다', () => {
    expect(labelProblem('1.0.5', '1.1.0')).toBe('v1.1.0보다 커야 합니다');
    expect(labelProblem('1.1.0', '1.1.0')).toBe('v1.1.0보다 커야 합니다');
    expect(labelProblem('1.2.0', '1.1.0')).toBeNull();
  });

  it('형식이 틀리면 형식 문구, 비어 있으면 문구가 없다', () => {
    expect(labelProblem('v1.2', null)).toBe(
      '1.0.0 또는 1.0.0-beta.1 형식이어야 합니다',
    );
    expect(labelProblem('  ', '1.1.0')).toBeNull();
  });
});

describe('`태그 달기` 켜짐 (CD-14)', () => {
  it('첫 태그는 노트 없이 된다(AC-CD-07)', () => {
    expect(
      tagFormReady(
        { label: '1.0.0', changeSummary: '', changeReason: '' },
        UNTAGGED,
      ),
    ).toBe(true);
  });

  it('두 번째부터 노트 한 칸이라도 비면 꺼진다(AC-CD-02)', () => {
    expect(tagFormReady({ label: '1.2.0', ...NOTES }, TAGGED)).toBe(true);
    expect(
      tagFormReady({ label: '1.2.0', ...NOTES, changeReason: '  ' }, TAGGED),
    ).toBe(false);
  });

  it('번호가 비거나 틀리면 꺼진다', () => {
    expect(tagFormReady({ label: '', ...NOTES }, TAGGED)).toBe(false);
    expect(tagFormReady({ label: '1.0.5', ...NOTES }, TAGGED)).toBe(false);
  });
});

describe('태그를 달 수 없는 때', () => {
  it('저장되지 않은 편집이 있으면 저장 중, 저장된 내용이 없으면 그 안내', () => {
    expect(tagBlocker(TAGGED, true)).toBe(SAVING_NOTICE);
    expect(tagBlocker({ ...UNTAGGED, saved: false }, false)).toBe(
      NOTHING_SAVED_NOTICE,
    );
    expect(tagBlocker({ ...UNTAGGED, saved: false }, true)).toBe(SAVING_NOTICE);
    expect(tagBlocker(TAGGED, false)).toBeNull();
  });
});

describe('번호 칸 처음 값', () => {
  it('첫 태그 1.0.0 · 그 뒤 다음 minor · 사전 버전 뒤 정식 번호', () => {
    expect(initialLabel(UNTAGGED)).toBe('1.0.0');
    expect(initialLabel(TAGGED)).toBe('1.2.0');
    expect(initialLabel({ ...TAGGED, maxLabel: '1.2.0-beta.1' })).toBe('1.2.0');
  });
});

describe('노트 수정 저장', () => {
  it('앞뒤 공백만 다르거나 그대로면 바뀌지 않은 것이다', () => {
    const saved = { changeSummary: SUMMARY_TEXT, changeReason: null };
    expect(
      notesChanged(saved, {
        changeSummary: ` ${SUMMARY_TEXT} `,
        changeReason: '',
      }),
    ).toBe(false);
    expect(
      notesChanged(saved, {
        changeSummary: SUMMARY_TEXT,
        changeReason: '이유',
      }),
    ).toBe(true);
  });
});
