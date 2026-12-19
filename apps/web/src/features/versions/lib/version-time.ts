const PAD = 2;

const pad = (value: number) => String(value).padStart(PAD, '0');

/** 버전 행의 시각: "11/25 14:02" (보는 사람의 시간대) */
export function versionTime(at: string): string {
  const date = new Date(at);
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
