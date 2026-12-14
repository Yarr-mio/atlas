import { Global, Module } from '@nestjs/common';
import { ENV } from '@/common/env/env.module.ts';
import { OBJECT_STORAGE } from '@/infra/storage/object-storage.ts';
import { S3Storage, type StorageEnv } from '@/infra/storage/s3.storage.ts';

@Global()
@Module({
  providers: [
    {
      provide: OBJECT_STORAGE,
      useFactory: (env: StorageEnv) => new S3Storage(env),
      inject: [ENV],
    },
  ],
  exports: [OBJECT_STORAGE],
})
export class StorageModule {}
