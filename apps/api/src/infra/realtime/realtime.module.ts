import { Global, Module } from '@nestjs/common';
import { RealtimeBus } from '@/infra/realtime/realtime-bus.ts';
import { RevocationBus } from '@/infra/realtime/revocation-bus.ts';

@Global()
@Module({
  providers: [RealtimeBus, RevocationBus],
  exports: [RealtimeBus, RevocationBus],
})
export class RealtimeModule {}
