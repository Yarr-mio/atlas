const FENCE_PATTERN = /^[ \t]{0,3}(`{3,}|~{3,})/;

/**
 * 줄을 차례로 받아 그 줄이 코드 블록(여닫는 펜스 줄 포함)인지 알려 준다.
 * 펜스는 ``` 또는 ~~~ 3개 이상(앞 공백 3칸까지)이고, 같은 글자로 같거나 더 길게 닫는다. 닫히지 않으면 끝까지 코드다
 */
export function codeFenceTracker(): (line: string) => boolean {
  let fence: string | null = null;
  return (line) => {
    const marker = FENCE_PATTERN.exec(line)?.[1];
    if (marker === undefined) {
      return fence !== null;
    }
    if (fence === null) {
      fence = marker;
    } else if (marker[0] === fence[0] && marker.length >= fence.length) {
      fence = null;
    }
    return true;
  };
}
