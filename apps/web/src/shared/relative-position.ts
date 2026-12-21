import * as Y from 'yjs';

/** Yjs 상대 위치 ↔ base64(댓글 대상 위치의 저장 형태) */
export function encodeRelative(relative: Y.RelativePosition): string {
  return btoa(String.fromCharCode(...Y.encodeRelativePosition(relative)));
}

/** base64 → Yjs 상대 위치. 깨진 값이면 null */
export function decodeRelative(text: string): Y.RelativePosition | null {
  try {
    return Y.decodeRelativePosition(
      Uint8Array.from(atob(text), (char) => char.charCodeAt(0)),
    );
  } catch {
    return null;
  }
}
