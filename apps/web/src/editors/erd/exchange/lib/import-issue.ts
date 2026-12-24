/** 파일에서 그대로 가져오지 않은 곳 */
export interface ImportIssue {
  readonly line: number;
  readonly message: string;
  /** 못 읽어 빠진 것(true) · ERD가 담지 않아 건너뛰었거나 이름을 바꾼 것(false) */
  readonly unread: boolean;
}
