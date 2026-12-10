import { describe, expect, it, vi } from 'vitest';
import { ArgumentsHost, BadRequestException, ForbiddenException, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { AppError } from '../errors/app-error';

function capture(exception: unknown) {
  const json = vi.fn((_body: unknown) => undefined);
  const status = vi.fn((_code: number) => response);

  const response = { status, json };
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: status.mock.calls[0]?.[0], body: json.mock.calls[0]?.[0] as any };
}

describe('Stage31D-2 AllExceptionsFilter error contract (isolated, no DB)', () => {
  it('401 missing/invalid JWT -> UNAUTHORIZED', () => {
    expect(capture(new UnauthorizedException()).status).toBe(401);
    expect(capture(new UnauthorizedException()).body).toMatchObject({ success: false, errorCode: 'UNAUTHORIZED' });
  });
  it('403 role denial -> FORBIDDEN', () => {
    expect(capture(new ForbiddenException())).toMatchObject({ status: 403, body: { success: false, errorCode: 'FORBIDDEN', message: expect.any(String) } });
  });
  it('404 missing resource -> NOT_FOUND', () => {
    expect(capture(new NotFoundException())).toMatchObject({ status: 404, body: { success: false, errorCode: 'NOT_FOUND', message: expect.any(String) } });
  });
  it('400 array validation messages become one string', () => {
    expect(capture(new BadRequestException({ message: ['a invalid', 'b invalid'] }))).toMatchObject({ status: 400, body: { success: false, errorCode: 'VALIDATION_ERROR', message: 'a invalid; b invalid' } });
  });
  it('400 Zod-like issues include normalized details', () => {
    const zodLike = { name: 'ZodError', issues: [{ path: ['answers', 0], message: 'Required' }] };
    expect(capture(zodLike)).toMatchObject({ status: 400, body: { success: false, errorCode: 'VALIDATION_ERROR', details: [{ path: 'answers.0', message: 'Required' }] } });
  });
  it('AppError preserves custom status and error code', () => {
    expect(capture(new AppError('ACCOUNT_BANNED', 401, 'Account banned'))).toEqual({ status: 401, body: { success: false, message: 'Account banned', errorCode: 'ACCOUNT_BANNED' } });
  });
  it('429 throttle -> RATE_LIMITED', () => {
    expect(capture(new ThrottlerException())).toEqual({ status: 429, body: { success: false, message: 'Too many requests', errorCode: 'RATE_LIMITED' } });
  });
  it('500 unexpected error hides internals in response AND logs', () => {
    const logSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
    const out = capture(new Error('private database credentials'));
    expect(out).toEqual({ status: 500, body: { success: false, message: 'Internal server error', errorCode: 'INTERNAL_ERROR' } });
    expect(JSON.stringify(out)).not.toContain('private database credentials');
    expect(logSpy).toHaveBeenCalled();
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('private database credentials');
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('Error:');
    } finally {
      logSpy.mockRestore();
    }
  });
  it('500 non-Error thrown value is not written to logs', () => {
    const logSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      const out = capture('secret=do-not-log');
      expect(out.status).toBe(500);
      expect(JSON.stringify(logSpy.mock.calls)).not.toContain('do-not-log');
    } finally {
      logSpy.mockRestore();
    }
  });
});
