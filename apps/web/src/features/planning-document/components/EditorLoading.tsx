/** 편집기 모듈을 받는 동안의 본문(R-6) */
export function EditorLoading() {
  return (
    <p
      role="status"
      className="flex h-full items-center justify-center p-8 text-body text-text-tertiary"
    >
      편집 화면을 불러오는 중입니다.
    </p>
  );
}
