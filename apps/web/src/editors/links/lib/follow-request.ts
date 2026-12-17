/**
 * 연결 따라가기 요청(TR-2 · C-6 `?anchor=`): 문서를 열며 고를 항목. 같은 항목을 다시 따라가도 새 요청이라
 * 편집기는 객체가 바뀔 때마다 한 번 한다
 */
export interface FollowRequest {
  readonly itemId: string;
}
