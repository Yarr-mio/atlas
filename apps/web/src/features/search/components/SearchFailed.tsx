import { CircleAlert } from 'lucide-react';

/** 검색 요청이 실패했을 때(W08 결정 7). 앞 결과를 두지 않고 이 안내만 보인다 */
export function SearchFailed() {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 px-4 pt-6 pb-5"
    >
      <CircleAlert aria-hidden className="size-6 text-text-danger" />
      <p className="text-body-sm font-semibold text-text">
        검색하지 못했습니다. 잠시 뒤 다시 입력해 보세요.
      </p>
    </div>
  );
}
