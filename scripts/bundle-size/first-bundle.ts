/** Vite 빌드 manifest(.vite/manifest.json)의 청크 한 칸. 필요한 칸만 둔다 */
export interface ManifestChunk {
  file: string;
  isEntry?: boolean;
  /** 정적 import하는 청크의 manifest 키 */
  imports?: string[];
}

export type Manifest = Record<string, ManifestChunk>;

/** 첫 묶음 상한(kB, 압축 전). Vite 빌드 출력과 같이 1 kB = 1,000바이트 */
export const FIRST_BUNDLE_LIMIT_KB = 900;
export const BYTES_PER_KB = 1000;

export interface FirstBundleReport {
  files: string[];
  totalBytes: number;
  overLimit: boolean;
}

/** 진입 청크와 그것이 정적으로 불러오는 청크(그 청크가 불러오는 것까지). 동적 import는 뺀다 */
export function firstBundleFiles(manifest: Manifest): string[] {
  const seen = new Set<string>();
  const visit = (key: string): void => {
    const chunk = manifest[key];
    if (chunk === undefined || seen.has(key)) {
      return;
    }
    seen.add(key);
    chunk.imports?.forEach(visit);
  };
  Object.keys(manifest)
    .filter((key) => manifest[key]?.isEntry === true)
    .forEach(visit);
  return [...seen].map((key) => manifest[key]?.file ?? key);
}

export function firstBundleReport(
  manifest: Manifest,
  sizeOf: (file: string) => number,
): FirstBundleReport {
  const files = firstBundleFiles(manifest);
  const totalBytes = files.reduce((sum, file) => sum + sizeOf(file), 0);
  return {
    files,
    totalBytes,
    overLimit: totalBytes > FIRST_BUNDLE_LIMIT_KB * BYTES_PER_KB,
  };
}
