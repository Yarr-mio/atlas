/** 함께 보는 팀원 한 명(awareness `user`) */
export const TEAMMATE = {
  id: '00000000-0000-4000-8000-0000000000c1',
  name: '지은',
};
const TEAMMATE_CLIENT = 9_999;
const BODY = '## 결정\n본문';

/**
 * 개발 문서 본문 연결 흉내(vi.mock 팩토리에서 부른다): 본문 한 줄과 함께 보는 팀원 한 명.
 * `vi.mock('@hocuspocus/provider', async (original) => (await import(...)).fakeDevDocProvider(original))`
 */
export async function fakeDevDocProvider(
  importOriginal: () => Promise<typeof import('@hocuspocus/provider')>,
) {
  const original = await importOriginal();
  const model = await import('@polaris/doc-model');
  const { Awareness } = await import('y-protocols/awareness');
  const schema = await import('@polaris/schema');
  class FakeProvider {
    readonly awareness: InstanceType<typeof Awareness>;

    constructor(options: {
      document: import('yjs').Doc;
      onSynced: (data: { state: boolean }) => void;
      onStatus: (data: { status: string }) => void;
    }) {
      this.awareness = new Awareness(options.document);
      this.awareness.states.set(TEAMMATE_CLIENT, {
        user: { ...TEAMMATE, color: schema.PresenceColor.enum.green },
      });
      queueMicrotask(() => {
        model.markdownTextOf(options.document).insert(0, BODY);
        options.onStatus({ status: original.WebSocketStatus.Connected });
        options.onSynced({ state: true });
      });
    }

    destroy(): void {
      this.awareness.destroy();
    }
  }
  return { ...original, HocuspocusProvider: FakeProvider };
}
