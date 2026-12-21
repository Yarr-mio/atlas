const INVALID_KEY = 'QA 번호 형식이 올바르지 않습니다';

/** QA 번호 형식이 아닐 때 안내 */
export function QaCaseKeyInvalid() {
  return (
    <p className="px-8 py-16 text-center text-body-sm text-text-tertiary">
      {INVALID_KEY}
    </p>
  );
}
