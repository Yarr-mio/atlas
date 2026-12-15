const QUOTES = /^["']|["']$/g;
const LOADED: FontFaceLoadStatus = 'loaded';

/** 페이지에 들어온 @font-face 중 그 글꼴 이름의 것 */
export function fontFacesOf(family: string): FontFace[] {
  return [...document.fonts].filter(
    (face) => face.family.replace(QUOTES, '') === family,
  );
}

/** 그 글꼴 파일을 하나라도 받았는지 */
export const isFontLoaded = (family: string): boolean =>
  fontFacesOf(family).some((face) => face.status === LOADED);
