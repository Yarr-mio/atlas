import { Global, Module } from '@nestjs/common';
import { RealtimeBus } from '@/infra/realtime/realtime-bus.ts';

@Global()
@Module({
  providers: [RealtimeBus],
  exports: [RealtimeBus],
})
export class RealtimeModule {}
