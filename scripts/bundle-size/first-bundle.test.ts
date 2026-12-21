import { describe, expect, it } from 'vitest';
import {
  BYTES_PER_KB,
  FIRST_BUNDLE_LIMIT_KB,
  firstBundleFiles,
  firstBundleReport,
  type Manifest,
} from './first-bundle.ts';

const LIMIT_BYTES = FIRST_BUNDLE_LIMIT_KB * BYTES_PER_KB;
const LAZY_EDITOR_BYTES = LIMIT_BYTES + 1;

const MANIFEST: Manifest = {
  'index.html': {
    file: 'assets/index.js',
    isEntry: true,
    imports: ['_runtime.js'],
  },
  '_runtime.js': { file: 'assets/runtime.js', imports: ['_shared.js'] },
  '_shared.js': { file: 'assets/shared.js', imports: ['_runtime.js'] },
  'src/editors/prd/index.ts': {
    file: 'assets/prd.js',
    imports: ['_shared.js'],
  },
};

function sizes(table: Record<string, number>): (file: string) => number {
  return (file) => table[file] ?? 0;
}

describe('firstBundleFiles', () => {
  it('진입 청크와 정적 import를 따라간 청크만 센다(동적 import 청크는 뺀다)', () => {
    expect(firstBundleFiles(MANIFEST).sort()).toEqual([
      'assets/index.js',
      'assets/runtime.js',
      'assets/shared.js',
    ]);
  });
});

describe('firstBundleReport', () => {
  it('합계가 상한과 같으면 통과', () => {
    const report = firstBundleReport(
      MANIFEST,
      sizes({ 'assets/index.js': LIMIT_BYTES - 10, 'assets/shared.js': 10 }),
    );
    expect(report.totalBytes).toBe(LIMIT_BYTES);
    expect(report.overLimit).toBe(false);
  });

  it('합계가 900 kB를 넘으면 실패', () => {
    const report = firstBundleReport(
      MANIFEST,
      sizes({ 'assets/index.js': LIMIT_BYTES, 'assets/runtime.js': 1 }),
    );
    expect(report.overLimit).toBe(true);
  });

  it('동적 import 청크가 커도 첫 묶음 합계에 넣지 않는다', () => {
    const report = firstBundleReport(
      MANIFEST,
      sizes({ 'assets/index.js': 1, 'assets/prd.js': LAZY_EDITOR_BYTES }),
    );
    expect(report.overLimit).toBe(false);
  });
});
