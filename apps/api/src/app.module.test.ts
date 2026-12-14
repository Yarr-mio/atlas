import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { AppModule } from '@/app.module.ts';
import { INVITE_LINK_KEY_BYTES } from '@/common/env/env.ts';

describe('AppModule', () => {
  it('Nest 앱 컨텍스트를 만들 수 있다', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://polaris:polaris@localhost:5432/x');
    vi.stubEnv('LOG_LEVEL', 'silent');
    vi.stubEnv('S3_BUCKET', 'polaris-assets');
    vi.stubEnv(
      'INVITE_LINK_KEY',
      randomBytes(INVITE_LINK_KEY_BYTES).toString('base64'),
    );
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    await app.close();
    expect(moduleRef).toBeDefined();
  });
});
