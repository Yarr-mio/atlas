import { Global, Module } from '@nestjs/common';
import { parseEnv } from '@/common/env/env.ts';

export const ENV = Symbol('ENV');

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: () => parseEnv(process.env) }],
  exports: [ENV],
})
export class EnvModule {}
