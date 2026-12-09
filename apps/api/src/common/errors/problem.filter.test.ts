import 'reflect-metadata';
import {
  Controller,
  Get,
  HttpStatus,
  type INestApplication,
  Module,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppError } from '@/common/errors/app-error.ts';
import { ProblemFilter } from '@/common/errors/problem.filter.ts';

@Controller('probe')
class ProbeController {
  @Get('conflict')
  conflict(): never {
    throw new AppError(
      ErrorCode.TenantWorkspaceMismatch,
      HttpStatus.FORBIDDEN,
      '다른 워크스페이스',
      { current: { id: 'x' } },
    );
  }

  @Get('crash')
  crash(): never {
    throw new Error('db password=secret');
  }
}

@Module({
  controllers: [ProbeController],
  providers: [{ provide: APP_FILTER, useClass: ProblemFilter }],
})
class ProbeModule {}

describe('ProblemFilter', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProbeModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0);
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  it('AppError를 RFC 9457 problem으로 바꾼다', async () => {
    const res = await fetch(`${baseUrl}/probe/conflict?x=1`);
    expect(res.status).toBe(403);
    expect(res.headers.get('content-type')).toMatch(
      /^application\/problem\+json/,
    );
    expect(await res.json()).toEqual({
      type: 'https://polaris.dev/errors/tenant.workspace_mismatch',
      title: 'Forbidden',
      status: 403,
      code: 'tenant.workspace_mismatch',
      detail: '다른 워크스페이스',
      instance: '/probe/conflict',
      current: { id: 'x' },
    });
  });

  it('Nest HttpException(없는 경로)도 problem으로 바꾼다', async () => {
    const res = await fetch(`${baseUrl}/nowhere`);
    const body = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(404);
    expect(body).toMatchObject({
      status: 404,
      code: 'request.not_found',
      instance: '/nowhere',
    });
  });

  it('알 수 없는 예외는 500으로, 내부 정보 없이 요청 ID만 남긴다', async () => {
    const res = await fetch(`${baseUrl}/probe/crash`);
    const body = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(500);
    expect(body['code']).toBe('server.internal');
    expect(JSON.stringify(body)).not.toContain('secret');
    expect(body['instance']).toMatch(/^urn:uuid:[0-9a-f-]{36}$/);
  });
});
