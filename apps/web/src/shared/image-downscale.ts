/** 긴 변이 maxEdge보다 크면 비율을 지켜 줄인 같은 형식 파일, 아니면 원본 그대로(PRD-12) */
export async function downscaleImage(
  file: File,
  maxEdge: number,
): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const longest = Math.max(bitmap.width, bitmap.height);
  if (longest <= maxEdge) {
    bitmap.close();
    return file;
  }
  const scale = maxEdge / longest;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: file.type });
  return new File([blob], file.name, { type: blob.type });
}
