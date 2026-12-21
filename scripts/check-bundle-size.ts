import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  BYTES_PER_KB,
  FIRST_BUNDLE_LIMIT_KB,
  firstBundleReport,
  type Manifest,
} from './bundle-size/first-bundle.ts';

/** pnpm --filter @polaris/web build 결과 */
const WEB_DIST = 'apps/web/dist';
const MANIFEST_PATH = join(WEB_DIST, '.vite/manifest.json');
/** Vite 빌드 출력과 같은 소수 자리 */
const KB_DIGITS = 2;

function kb(bytes: number): string {
  return `${(bytes / BYTES_PER_KB).toFixed(KB_DIGITS)} kB`;
}

const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;
const sizeOf = (file: string): number => statSync(join(WEB_DIST, file)).size;
const report = firstBundleReport(manifest, sizeOf);

for (const file of report.files) {
  console.log(`  ${file}  ${kb(sizeOf(file))}`);
}
console.log(
  `첫 묶음 합계 ${kb(report.totalBytes)} (상한 ${FIRST_BUNDLE_LIMIT_KB} kB)`,
);

if (report.overLimit) {
  console.error(
    `✖ [bundle-size] 첫 화면 묶음이 ${FIRST_BUNDLE_LIMIT_KB} kB를 넘었다. 편집기 · 큰 라이브러리를 첫 묶음에서 정적으로 import하지 말고 지연 로딩하거나 가벼운 하위 영역으로 떼어라.`,
  );
  process.exit(1);
}
