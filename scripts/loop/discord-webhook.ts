type Fetch = typeof fetch;

/** 조각을 순서대로 웹훅에 보낸다. 에러 메시지에는 웹훅 URL을 넣지 않는다. */
export async function sendToDiscord(
  chunks: string[],
  webhookUrl: string,
  fetchFn: Fetch = fetch,
): Promise<void> {
  for (const [index, content] of chunks.entries()) {
    const position = `${index + 1}/${chunks.length}번째 조각`;
    let response: Response;
    try {
      response = await fetchFn(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
    } catch {
      throw new Error(`디스코드 전송 실패: ${position} 네트워크 오류`);
    }
    if (!response.ok) {
      throw new Error(
        `디스코드 전송 실패: ${position} HTTP ${response.status}`,
      );
    }
  }
}
