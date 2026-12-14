/** CSV 하나 최대 크기 8MB(LB-4 · DEC-14). 고를 때 막는다 */
export const CSV_MAX_BYTES = 8_388_608;
export const CSV_TOO_LARGE_MESSAGE = 'CSV는 8MB까지 가져올 수 있습니다.';
export const CSV_ACCEPT = '.csv,text/csv';

/** 미리보기에 그리는 최대 행 수. 넘는 겹침 행은 `모두 건너뛰기` · `모두 덮어쓰기`로 정한다 */
export const CSV_PREVIEW_ROWS = 100;

/** 새 표 이름: 파일 이름에서 확장자를 뺀 것, 비면 이것 */
export const CSV_DEFAULT_TABLE_TITLE = '가져온 표';
