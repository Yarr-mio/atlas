import { describe, expect, it } from 'vitest';
import {
  ExportFormat,
  exportFileName,
} from '@/features/planning-document/lib/export-file-name';

describe('내보낸 파일 이름 (PRD-14)', () => {
  it('PRD는 문서명을 쓴다', () => {
    expect(exportFileName('prd', '공고 지원 PRD', ExportFormat.Word)).toBe(
      '공고 지원 PRD.docx',
    );
  });

  it('PRD 문서명이 비었으면(공백만 있어도) `PRD`', () => {
    expect(exportFileName('prd', '  ', ExportFormat.Pdf)).toBe('PRD.pdf');
  });

  it('파일 이름에 못 쓰는 글자는 `_`로 바꾼다', () => {
    expect(exportFileName('prd', '1/2: 지원', ExportFormat.Pdf)).toBe(
      '1_2_ 지원.pdf',
    );
  });

  it('다른 기획 문서는 종류 이름(문서명 칸이 없다)', () => {
    expect(exportFileName('policy', '무시', ExportFormat.Pdf)).toBe(
      '정책 정의표.pdf',
    );
    expect(exportFileName('ia', '', ExportFormat.Pdf)).toBe('IA.pdf');
    expect(exportFileName('flow', '', ExportFormat.Pdf)).toBe(
      '사용자 흐름.pdf',
    );
    expect(exportFileName('screens', '', ExportFormat.Pdf)).toBe(
      '화면 설계.pdf',
    );
  });
});
