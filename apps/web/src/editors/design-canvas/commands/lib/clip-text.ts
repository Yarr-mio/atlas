import { ScreenClip } from '@polaris/schema';

/** 클립보드에 쓰는 글자(JSON) */
export function clipText(clip: ScreenClip): string {
  return JSON.stringify(clip);
}

/** 클립보드 글자 → 화면 설계 클립. 다른 앱 글자 · 모양이 맞지 않는 JSON이면 null(신뢰 경계) */
export function parseClip(text: string): ScreenClip | null {
  try {
    const parsed = ScreenClip.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

let lastCopied: string | null = null;

/**
 * 이 탭에서 마지막으로 복사한 글자. 브라우저가 클립보드 이벤트를 주지 않을 때(우클릭 메뉴 붙여넣기 ·
 * 키 이벤트만 오는 환경) 쓴다. 다른 탭 · 앱의 클립보드는 붙여넣기 이벤트로 받는다
 */
export const clipMemory = {
  read: (): string | null => lastCopied,
  write: (text: string): void => {
    lastCopied = text;
  },
};
