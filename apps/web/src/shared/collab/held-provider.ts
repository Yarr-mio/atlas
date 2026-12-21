import {
  HocuspocusProvider,
  type HocuspocusProviderConfiguration,
} from '@hocuspocus/provider';
import type { RemoteHold } from '@/shared/collab/remote-hold';

/** 받은 메시지를 RemoteHold가 열려 있을 때만 반영하는 provider(D-18 조합 중 원격 반영 보류) */
export class HeldProvider extends HocuspocusProvider {
  private readonly remoteHold: RemoteHold;

  constructor(
    configuration: HocuspocusProviderConfiguration,
    remoteHold: RemoteHold,
  ) {
    super(configuration);
    this.remoteHold = remoteHold;
  }

  override onMessage(event: MessageEvent): void {
    this.remoteHold.pass(() => super.onMessage(event));
  }
}
