/** 예시로 쓰는 자리 글자. 주소 안의 비밀번호와 이름 뒤의 값에 함께 쓴다 */
const PASSWORD_PLACEHOLDER =
  /^(?:<.*>|\$\{?.*\}?|%\w+%|\*+|x+|pass(?:word)?|pw|secret|change-?me|example)$/i;
/** 글에 자리만 적은 값 */
const TEXT_PLACEHOLDER = /^(?:\{.*\}|\[.*\]|\.+|…|your[-_].*|비밀번호)$/i;
/** 자리만 보여 주려고 적은 키(`sk_live_xxxxxxxx` · `ghp_your_token_here`) */
const TOKEN_PLACEHOLDER = /x{6,}|your[-_]|example/i;

export const isPlaceholder = (value: string): boolean =>
  PASSWORD_PLACEHOLDER.test(value) || TEXT_PLACEHOLDER.test(value);

export const isTokenPlaceholder = (token: string): boolean =>
  TOKEN_PLACEHOLDER.test(token);
